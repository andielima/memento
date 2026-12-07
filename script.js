/* =========================================================
   Memento — lista do que você FEZ (e lembretes sem cobrança)
   Os dados ficam salvos só neste aparelho (localStorage).
   ========================================================= */

// Não mudar esta chave: é onde seus registros já estão salvos.
const STORAGE_KEY = 'meuapp-v1';

const PALETTE = [
    '#ffb7b2', '#ffdac1', '#e2f0cb', '#b5ead7', '#c7ceea',
    '#ff9aa2', '#ffb3ba', '#baffc9', '#bae1ff', '#e8def8',
    '#f3eef9', '#e0dbec', '#d2cbd4', '#9f96a6', '#4a4450',
    // cores mais fortes
    '#e5484d', '#f76b15', '#ffc53d', '#46a758', '#12a594',
    '#3e63dd', '#8e4ec6', '#d6409f', '#a3185b', '#a0704a',
    '#0090ff', '#8db600', '#d9a400', '#5b6b82', '#1f1f24'
];

const WEEKDAY_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const REPEAT_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/></svg>';

/* ---------- Datas (sempre no fuso do celular) ---------- */

function pad(n) { return n < 10 ? '0' + n : '' + n; }

function toDayId(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function fromDayId(dayId) {
    const [y, m, d] = dayId.split('-').map(Number);
    return new Date(y, m - 1, d);
}

function todayId() { return toDayId(new Date()); }

function addDays(dayId, n) {
    const d = fromDayId(dayId);
    d.setDate(d.getDate() + n);
    return toDayId(d);
}

function addMonthsKeepDay(dayId, n) {
    const d = fromDayId(dayId);
    const day = d.getDate();
    const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(day, lastDay));
    return toDayId(target);
}

function daysBetween(fromId, toId) {
    return Math.round((fromDayId(toId) - fromDayId(fromId)) / 86400000);
}

const fmtWeekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' });
const fmtMonthName = new Intl.DateTimeFormat('pt-BR', { month: 'long' });

function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// "19 de junho - Sexta"
function longLabel(dayId) {
    const d = fromDayId(dayId);
    const weekday = capitalize(fmtWeekday.format(d).replace('-feira', ''));
    return `${d.getDate()} de ${fmtMonthName.format(d)} - ${weekday}`;
}

// "19 de junho"
function dayMonthLabel(dayId) {
    const d = fromDayId(dayId);
    return `${d.getDate()} de ${fmtMonthName.format(d)}`;
}

// "19/06/26"
function shortLabel(dayId) {
    const [y, m, d] = dayId.split('-');
    return `${d}/${m}/${y.slice(2)}`;
}

function relativeLabel(dayId) {
    const diff = daysBetween(dayId, todayId());
    if (diff === 0) return 'hoje';
    if (diff === 1) return 'ontem';
    if (diff < 0) return `daqui a ${-diff} dia${diff === -1 ? '' : 's'}`;
    if (diff < 60) return `há ${diff} dias`;
    const months = Math.floor(diff / 30);
    return `há ${months} meses`;
}

/* ---------- Dados ---------- */

function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            return {
                done: Array.isArray(parsed.done) ? parsed.done : [],
                todos: Array.isArray(parsed.todos) ? parsed.todos.map(t => ({ ...t, repeat: normalizeRepeat(t.repeat) })) : [],
                prefs: Object.assign({ todoColor: PALETTE[0], doneColor: PALETTE[0] }, parsed.prefs || {})
            };
        }
    } catch (e) {
        console.warn('Não consegui ler os dados salvos', e);
    }
    return { done: [], todos: [], prefs: { todoColor: PALETTE[0], doneColor: PALETTE[0] } };
}

let state = loadState();

function saveState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
        showToast('Ops, não consegui salvar 😕');
        console.error(e);
    }
}

// Pede ao navegador para não apagar os dados sozinho
if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
}

/* ---------- Estado de tela ---------- */

let currentDay = todayId();
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();
let selectedDay = currentDay;
let calendarView = 'month';

const $ = (id) => document.getElementById(id);

/* ---------- Toast (substitui os alert) ---------- */

let toastTimer;
function showToast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------- Abas ---------- */

const TAB_KEY = 'iremember-last-tab';

function switchTab(tabName) {
    try { localStorage.setItem(TAB_KEY, tabName); } catch (e) {}
    document.querySelectorAll('.tab-btn').forEach(btn =>
        btn.classList.toggle('active', btn.dataset.tab === tabName));
    document.querySelectorAll('.tab-section').forEach(sec =>
        sec.classList.toggle('active', sec.id === `tab-${tabName}`));
    document.querySelector('.tab-content').scrollTop = 0;
    closeColorMenus();

    if (tabName === 'calendar') renderCalendar();
    if (tabName === 'done') renderTodayDoneList();
    if (tabName === 'todo') renderTodoList();
}

/* ---------- Cores ---------- */

function buildColorDropdown(type) {
    const dd = $(`${type}-color-dropdown`);
    dd.innerHTML = '';
    PALETTE.forEach(color => {
        const opt = document.createElement('button');
        opt.className = 'color-opt';
        opt.style.backgroundColor = color;
        opt.setAttribute('aria-label', `Cor ${color}`);
        opt.addEventListener('click', (e) => {
            e.stopPropagation();
            selectColor(type, color);
        });
        dd.appendChild(opt);
    });
}

function selectColor(type, color) {
    state.prefs[`${type}Color`] = color;
    saveState();
    $(`${type}-color-preview`).style.backgroundColor = color;
    closeColorMenus();
}

function toggleColorMenu(type) {
    const dd = $(`${type}-color-dropdown`);
    const open = dd.classList.contains('open');
    closeColorMenus();
    if (!open) dd.classList.add('open');
}

function closeColorMenus() {
    document.querySelectorAll('.color-dropdown').forEach(d => d.classList.remove('open'));
}

/* ---------- Data do topo ---------- */

function renderTodayLabels() {
    const d = fromDayId(currentDay);
    document.querySelectorAll('[data-today-weekday]').forEach(el => {
        el.textContent = fmtWeekday.format(d);
    });
    document.querySelectorAll('[data-today-label]').forEach(el => {
        el.textContent = dayMonthLabel(currentDay);
    });
    const dateInput = $('done-retro-date');
    dateInput.max = currentDay;
    if (!dateInput.value || dateInput.value > currentDay) dateInput.value = currentDay;
    updateRetroDateLabel();
}

function updateRetroDateLabel() {
    const value = $('done-retro-date').value;
    $('date-btn-text').textContent =
        (!value || value === currentDay) ? 'Hoje'
        : value === addDays(currentDay, -1) ? 'Ontem'
        : shortLabel(value);
}

// Se o app ficar aberto de um dia para o outro, atualiza tudo
function checkDayChange() {
    const now = todayId();
    if (now !== currentDay) {
        const wasToday = $('done-retro-date').value === currentDay;
        currentDay = now;
        if (wasToday) $('done-retro-date').value = now;
        const d = new Date();
        calYear = d.getFullYear();
        calMonth = d.getMonth();
        renderAll();
    }
}

/* ---------- TO DO ---------- */

function isSleeping(task) {
    return task.hiddenUntil && task.hiddenUntil > currentDay;
}

function renderTodoList() {
    const ul = $('todo-list');
    ul.innerHTML = '';

    const active = state.todos.filter(t => !isSleeping(t));
    const sleeping = state.todos
        .filter(isSleeping)
        .sort((a, b) => a.hiddenUntil.localeCompare(b.hiddenUntil));

    if (active.length === 0) {
        ul.appendChild(emptyState('Sem pressa: aqui é só pra não esquecer ✨'));
    }
    active.forEach(task => ul.appendChild(todoItem(task)));

    const label = $('recurring-label');
    const sleepUl = $('sleeping-list');
    sleepUl.innerHTML = '';
    label.hidden = sleeping.length === 0;
    sleepUl.hidden = sleeping.length === 0 || !showRecurring;
    label.setAttribute('aria-expanded', String(showRecurring));
    sleeping.forEach(task => sleepUl.appendChild(todoItem(task, true)));
}

function todoItem(task, sleeping = false) {
    const li = document.createElement('li');
    li.style.setProperty('--item-color', task.color);
    if (sleeping) li.classList.add('is-sleeping');

    const check = document.createElement('button');
    check.className = 'check-circle';
    check.setAttribute('aria-label', 'Marcar como feito');
    check.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!sleeping) completeTodo(task.id, li);
    });
    if (sleeping) check.disabled = true;

    const text = document.createElement('span');
    text.className = 'item-text';
    text.textContent = task.text;

    li.append(check, text);

    if (task.repeat) {
        const tag = document.createElement('span');
        tag.className = 'sync-icon-tag';
        tag.textContent = sleeping ? `volta ${shortLabel(task.hiddenUntil).slice(0, 5)}` : repeatTag(task.repeat);
        li.appendChild(tag);
    }

    li.addEventListener('click', () => openEditTodo(task.id));
    return li;
}

function addTodo() {
    const input = $('todo-input');
    const text = input.value.trim();
    if (!text) { input.focus(); return; }

    state.todos.push({
        id: newId(),
        text,
        color: state.prefs.todoColor,
        repeat: newTodoRepeat,
        hiddenUntil: initialHidden(newTodoRepeat),
        createdAt: Date.now()
    });
    saveState();
    input.value = '';
    newTodoRepeat = null;
    renderRepeatChip();
    renderTodoList();
}

/* ---------- Repetição ---------- */

let newTodoRepeat = null;
let showRecurring = false;

// Converte o formato antigo ('daily', 'weekly'...) para o novo
function normalizeRepeat(r) {
    if (!r || r === 'none') return null;
    if (typeof r === 'string') return { freq: r, interval: 1, weekdays: [], monthDays: [], until: null };
    const num = (a, b) => a - b;
    return {
        freq: r.freq || 'daily',
        interval: Math.max(1, parseInt(r.interval, 10) || 1),
        weekdays: Array.isArray(r.weekdays) ? r.weekdays.slice().sort(num) : [],
        monthDays: Array.isArray(r.monthDays) ? r.monthDays.slice().sort(num) : [],
        until: r.until || null
    };
}

function unit(freq, n) {
    if (freq === 'daily') return n === 1 ? 'dia' : 'dias';
    if (freq === 'weekly') return n === 1 ? 'semana' : 'semanas';
    return n === 1 ? 'mês' : 'meses';
}

function joinList(names) {
    return names.length > 1 ? names.slice(0, -1).join(', ') + ' e ' + names[names.length - 1] : names[0];
}

function weekdayList(days) {
    return joinList(days.map(d => WEEKDAY_SHORT[d]));
}

// Etiqueta curta no item da lista
function repeatTag(r) {
    if (!r) return '';
    if (r.freq === 'weekly' && r.weekdays.length) {
        const days = r.weekdays.length === 7 ? 'Todo dia' : r.weekdays.map(d => capitalize(WEEKDAY_SHORT[d])).join(', ');
        return r.interval > 1 ? `${days} · ${r.interval} sem.` : days;
    }
    if (r.freq === 'monthly' && r.monthDays.length) {
        const days = (r.monthDays.length === 1 ? 'Dia ' : 'Dias ') + r.monthDays.join(', ');
        return r.interval > 1 ? `${days} · ${r.interval} meses` : days;
    }
    if (r.interval === 1) return { daily: 'Diário', weekly: 'Semanal', monthly: 'Mensal' }[r.freq];
    return `A cada ${r.interval} ${unit(r.freq, r.interval)}`;
}

// Frase completa, usada na tela de repetição
function repeatSentence(r) {
    if (!r) return 'Não repete';
    let s;
    if (r.interval === 1) s = { daily: 'Repete todo dia', weekly: 'Repete toda semana', monthly: 'Repete todo mês' }[r.freq];
    else s = `Repete a cada ${r.interval} ${unit(r.freq, r.interval)}`;
    if (r.freq === 'weekly' && r.weekdays.length) s += `, ${r.weekdays.length === 7 ? 'todos os dias' : weekdayList(r.weekdays)}`;
    if (r.freq === 'monthly' && r.monthDays.length) s += r.monthDays.length === 1 ? `, no dia ${r.monthDays[0]}` : `, nos dias ${joinList(r.monthDays.map(String))}`;
    if (r.until) s += ` até ${shortLabel(r.until)}`;
    return s;
}

// Próximo dia (depois de fromDay) em que o lembrete volta; null = acabou
function nextOccurrence(r, fromDay) {
    if (!r) return null;
    let next;
    if (r.freq === 'daily') next = addDays(fromDay, r.interval);
    else if (r.freq === 'monthly') next = nextMonthly(r, fromDay);
    else if (!r.weekdays.length) {
        // Semanal sem dias marcados: volta no domingo da próxima semana (ou da semana do ciclo)
        const wd = fromDayId(fromDay).getDay();
        next = addDays(fromDay, 7 * r.interval - wd);
    }
    else {
        const wd = fromDayId(fromDay).getDay();
        const later = r.weekdays.find(d => d > wd);
        if (later !== undefined) next = addDays(fromDay, later - wd);
        else next = addDays(fromDay, 7 * r.interval - wd + r.weekdays[0]);
    }
    if (r.until && next > r.until) return null;
    return next;
}

// Janelinha de calendário (substitui o calendário padrão do Android)
function openDatePicker(value, opts, onPick) {
    const min = opts.min || null;
    const max = opts.max || null;
    let selected = value || currentDay;
    const start = fromDayId(selected);
    let y = start.getFullYear();
    let m = start.getMonth();

    const backdrop = el('div', { class: 'picker-backdrop' });
    const box = el('div', { class: 'picker', role: 'dialog', 'aria-modal': 'true' });
    const title = el('span', { class: 'picker-month' });
    const prev = el('button', { class: 'nav-arrow', 'aria-label': 'Mês anterior', text: '❮' });
    const next = el('button', { class: 'nav-arrow', 'aria-label': 'Próximo mês', text: '❯' });
    const grid = el('div', { class: 'days-grid picker-days' });

    function paint() {
        title.textContent = capitalize(`${fmtMonthName.format(new Date(y, m, 1))} ${y}`);
        const firstId = `${y}-${pad(m + 1)}-01`;
        const lastDay = new Date(y, m + 1, 0).getDate();
        const lastId = `${y}-${pad(m + 1)}-${pad(lastDay)}`;
        prev.disabled = !!(min && firstId <= min);
        next.disabled = !!(max && lastId >= max);

        grid.innerHTML = '';
        for (let i = 0; i < new Date(y, m, 1).getDay(); i++) grid.appendChild(el('div', { class: 'calendar-day blank' }));
        for (let d = 1; d <= lastDay; d++) {
            const id = `${y}-${pad(m + 1)}-${pad(d)}`;
            const c = el('button', { class: 'calendar-day', text: String(d) });
            if (id === currentDay) c.classList.add('today');
            if (id === selected) c.classList.add('selected');
            if ((min && id < min) || (max && id > max)) c.disabled = true;
            c.addEventListener('click', () => { selected = id; paint(); });
            grid.appendChild(c);
        }
    }
    prev.addEventListener('click', () => { m--; if (m < 0) { m = 11; y--; } paint(); });
    next.addEventListener('click', () => { m++; if (m > 11) { m = 0; y++; } paint(); });
    paint();

    function close() {
        backdrop.classList.remove('open');
        box.classList.remove('open');
        setTimeout(() => { backdrop.remove(); box.remove(); }, 200);
    }

    const weekdays = el('div', { class: 'weekdays' });
    WEEKDAY_SHORT.forEach(n => weekdays.appendChild(el('div', { text: n })));

    box.append(
        el('h3', { class: 'picker-title', text: opts.title || 'Escolha a data' }),
        el('div', { class: 'calendar-header-nav picker-nav' }, [prev, title, next]),
        weekdays,
        grid,
        el('div', { class: 'picker-actions' }, [
            el('button', { class: 'ghost-btn', text: 'Cancelar', onclick: close }),
            el('button', { class: 'primary-btn', text: 'OK', onclick: () => { onPick(selected); close(); } })
        ])
    );
    backdrop.addEventListener('click', close);
    document.body.append(backdrop, box);
    requestAnimationFrame(() => { backdrop.classList.add('open'); box.classList.add('open'); });
}

// Botão que mostra a data e abre o calendário
function dateButton(value, opts, onChange) {
    const btn = el('button', { class: 'date-field' });
    const label = v => (v === currentDay ? 'Hoje' : shortLabel(v));
    btn.textContent = label(value);
    btn.addEventListener('click', () => openDatePicker(value, opts, v => {
        value = v;
        btn.textContent = label(v);
        onChange(v);
    }));
    return btn;
}

// Janelinha para escolher os dias do mês
function openMonthDaysPicker(initial, onDone) {
    let selected = initial.slice();
    const backdrop = el('div', { class: 'picker-backdrop' });
    const box = el('div', { class: 'picker', role: 'dialog', 'aria-modal': 'true' });

    const grid = el('div', { class: 'monthday-chips' });
    function paint() {
        grid.innerHTML = '';
        for (let i = 1; i <= 31; i++) {
            const c = el('button', { class: 'weekday-chip' + (selected.includes(i) ? ' active' : ''), text: String(i) });
            c.addEventListener('click', () => {
                selected = selected.includes(i) ? selected.filter(x => x !== i) : [...selected, i].sort((a, b) => a - b);
                paint();
            });
            grid.appendChild(c);
        }
    }
    paint();

    function close() {
        backdrop.classList.remove('open');
        box.classList.remove('open');
        setTimeout(() => { backdrop.remove(); box.remove(); }, 200);
    }

    box.append(
        el('h3', { class: 'picker-title', text: 'Quais dias do mês?' }),
        grid,
        el('div', { class: 'picker-actions' }, [
            el('button', { class: 'ghost-btn', text: 'Limpar', onclick: () => { selected = []; paint(); } }),
            el('button', { class: 'primary-btn', text: 'OK', onclick: () => { onDone(selected); close(); } })
        ])
    );
    backdrop.addEventListener('click', close);
    document.body.append(backdrop, box);
    requestAnimationFrame(() => { backdrop.classList.add('open'); box.classList.add('open'); });
}

// Dias escolhidos que existem naquele mês (dia 31 em fevereiro vira o último dia)
function daysInThisMonth(monthDays, year, month) {
    const last = new Date(year, month + 1, 0).getDate();
    return [...new Set(monthDays.map(d => Math.min(d, last)))].sort((a, b) => a - b);
}

// Mensal: sem dias marcados volta no dia 1º do próximo mês; com dias, no próximo dia escolhido
function nextMonthly(r, fromDay) {
    const d = fromDayId(fromDay);
    if (r.monthDays.length) {
        const later = daysInThisMonth(r.monthDays, d.getFullYear(), d.getMonth()).find(x => x > d.getDate());
        if (later !== undefined) return toDayId(new Date(d.getFullYear(), d.getMonth(), later));
    }
    const target = new Date(d.getFullYear(), d.getMonth() + r.interval, 1);
    const day = r.monthDays.length ? daysInThisMonth(r.monthDays, target.getFullYear(), target.getMonth())[0] : 1;
    return toDayId(new Date(target.getFullYear(), target.getMonth(), day));
}

// Ao criar "toda segunda" numa quinta (ou "todo dia 10" no dia 3), ele só aparece no dia certo
function initialHidden(r) {
    if (!r) return null;
    const today = fromDayId(currentDay);
    if (r.freq === 'weekly' && r.weekdays.length) {
        if (r.weekdays.includes(today.getDay())) return null;
    } else if (r.freq === 'monthly' && r.monthDays.length) {
        if (daysInThisMonth(r.monthDays, today.getFullYear(), today.getMonth()).includes(today.getDate())) return null;
    } else return null;
    return nextOccurrence({ ...r, interval: 1, until: null }, currentDay);
}

function renderRepeatChip() {
    const chip = $('todo-repeat-btn');
    chip.innerHTML = REPEAT_ICON;
    const span = document.createElement('span');
    span.textContent = newTodoRepeat ? repeatTag(newTodoRepeat) : 'Não repetir';
    chip.appendChild(span);
    chip.classList.toggle('on', !!newTodoRepeat);
}

function switchEl(on, onChange) {
    const sw = el('button', { class: 'switch', role: 'switch', 'aria-checked': String(on) });
    sw.addEventListener('click', () => onChange(!on));
    return sw;
}

/* Tela "Repetir" (inspirada nos apps de hábito) */
function openRepeatSheet(initial, onApply, onBack) {
    let draft = initial ? { ...initial, weekdays: initial.weekdays.slice(), monthDays: (initial.monthDays || []).slice() } : null;
    let lastFreq = draft ? draft.freq : 'daily';

    openSheet(body => {
        const head = el('div', { class: 'repeat-head' });
        if (onBack) head.appendChild(el('button', { class: 'icon-btn back', 'aria-label': 'Voltar', text: '‹', onclick: onBack }));
        head.appendChild(el('h2', { class: 'sheet-title', text: 'Repetir' }));
        body.appendChild(head);

        const content = el('div', { class: 'repeat-content' });
        body.appendChild(content);

        function render() {
            content.innerHTML = '';

            // Liga / desliga
            const row = el('div', { class: 'setting-row' }, [
                el('div', {}, [
                    el('div', { class: 'setting-title', text: 'Repetir' }),
                    el('div', { class: 'setting-sub', text: 'Defina um ciclo para o lembrete' })
                ]),
                switchEl(!!draft, on => {
                    draft = on ? { freq: lastFreq, interval: 1, weekdays: [], monthDays: [], until: null } : null;
                    render();
                })
            ]);
            content.appendChild(row);

            if (draft) {
                // Diário / Semanal / Mensal
                const seg = el('div', { class: 'segmented' });
                [['daily', 'Diário'], ['weekly', 'Semanal'], ['monthly', 'Mensal']].forEach(([f, label]) => {
                    const b = el('button', { class: 'seg-btn' + (draft.freq === f ? ' active' : ''), text: label });
                    b.addEventListener('click', () => {
                        if (draft.freq !== f) { draft.freq = f; draft.interval = 1; draft.weekdays = []; draft.monthDays = []; lastFreq = f; render(); }
                    });
                    seg.appendChild(b);
                });
                content.appendChild(seg);

                // Intervalo
                const value = el('span', { class: 'stepper-value', text: `A cada ${draft.interval} ${unit(draft.freq, draft.interval)}` });
                const minus = el('button', { class: 'step-btn', 'aria-label': 'Menos', text: '−' });
                const plus = el('button', { class: 'step-btn', 'aria-label': 'Mais', text: '+' });
                if (draft.interval <= 1) minus.disabled = true;
                minus.addEventListener('click', () => { if (draft.interval > 1) { draft.interval--; render(); } });
                plus.addEventListener('click', () => { if (draft.interval < 99) { draft.interval++; render(); } });
                content.appendChild(el('div', { class: 'setting-row' }, [
                    el('div', { class: 'setting-title', text: 'Intervalo' }),
                    el('div', { class: 'stepper' }, [minus, value, plus])
                ]));

                // Dias da semana
                if (draft.freq === 'weekly') {
                    const days = el('div', { class: 'weekday-chips' });
                    WEEKDAY_SHORT.forEach((name, i) => {
                        const c = el('button', { class: 'weekday-chip' + (draft.weekdays.includes(i) ? ' active' : ''), text: name });
                        c.addEventListener('click', () => {
                            draft.weekdays = draft.weekdays.includes(i)
                                ? draft.weekdays.filter(x => x !== i)
                                : [...draft.weekdays, i].sort();
                            render();
                        });
                        days.appendChild(c);
                    });
                    content.appendChild(el('div', { class: 'setting-block' }, [
                        el('div', { class: 'setting-title', text: 'Nos dias' }),
                        el('div', { class: 'setting-sub', text: 'Opcional: deixe vazio para ele voltar todo domingo, no começo da semana' }),
                        days
                    ]));
                }

                // Dias do mês (abre uma janelinha)
                if (draft.freq === 'monthly') {
                    const pick = el('button', {
                        class: 'day-pick-btn' + (draft.monthDays.length ? ' on' : ''),
                        text: draft.monthDays.length ? joinList(draft.monthDays.map(String)) : 'Escolher'
                    });
                    pick.addEventListener('click', () => openMonthDaysPicker(draft.monthDays, days => {
                        draft.monthDays = days;
                        render();
                    }));
                    content.appendChild(el('div', { class: 'setting-block' }, [
                        el('div', { class: 'setting-row-inline' }, [
                            el('div', { class: 'setting-title', text: 'Nos dias' }),
                            pick
                        ]),
                        el('div', { class: 'setting-sub', text: 'Opcional: sem dias escolhidos, ele volta todo dia 1º, no começo do mês' })
                    ]));
                }

                // Data de término
                const endRow = el('div', { class: 'setting-row' }, [
                    el('div', { class: 'setting-title', text: 'Data de término' }),
                    switchEl(!!draft.until, on => {
                        draft.until = on ? addMonthsKeepDay(currentDay, 1) : null;
                        render();
                    })
                ]);
                content.appendChild(endRow);
                if (draft.until) {
                    const date = dateButton(draft.until, { min: currentDay, title: 'Até quando?' }, v => { draft.until = v; render(); });
                    content.appendChild(el('div', { class: 'sheet-date' }, [el('span', { text: 'Até' }), date]));
                }
            }

            const summary = el('p', { class: 'repeat-summary' });
            summary.innerHTML = REPEAT_ICON;
            summary.appendChild(el('span', { text: repeatSentence(draft) }));
            content.appendChild(summary);

            content.appendChild(el('button', {
                class: 'primary-btn wide', text: 'Aplicar',
                onclick: () => onApply(draft ? normalizeRepeat(draft) : null)
            }));
        }
        render();
    });
}

function completeTodo(id, li) {
    const task = state.todos.find(t => t.id === id);
    if (!task) return;

    // Vai para o histórico do dia de hoje
    state.done.push({
        id: newId(),
        dayId: currentDay,
        text: task.text,
        color: task.color,
        createdAt: Date.now()
    });

    let msg;
    const next = task.repeat ? nextOccurrence(task.repeat, currentDay) : null;
    if (!task.repeat) {
        state.todos = state.todos.filter(t => t.id !== id);
        msg = 'Feito! Foi para o seu Done 💜';
    } else if (!next) {
        state.todos = state.todos.filter(t => t.id !== id);
        msg = 'Feito! Essa foi a última vez 💜';
    } else {
        task.hiddenUntil = next;
        msg = next === addDays(currentDay, 1)
            ? 'Feito! Volta amanhã'
            : `Feito! Volta em ${shortLabel(next).slice(0, 5)}`;
    }
    saveState();

    li.classList.add('completing');
    setTimeout(() => {
        renderTodoList();
        renderTodayDoneList();
    }, 320);
    showToast(msg);
}

/* ---------- DONE ---------- */

function sortDone(list) {
    return list.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

function doneItem(entry, highlightQuery) {
    const li = document.createElement('li');
    li.style.setProperty('--item-color', entry.color);

    const dot = document.createElement('span');
    dot.className = 'done-check';
    dot.setAttribute('aria-hidden', 'true');
    dot.textContent = '✓';

    const text = document.createElement('span');
    text.className = 'item-text';
    text.textContent = entry.text;

    if (highlightQuery && matches(entry.text, highlightQuery)) li.classList.add('is-match');

    li.append(dot, text);
    li.addEventListener('click', () => openEditDone(entry.id));
    return li;
}

function renderTodayDoneList() {
    const ul = $('done-list');
    ul.innerHTML = '';
    const today = sortDone(state.done.filter(e => e.dayId === currentDay));

    const caption = $('done-caption');
    if (today.length === 0) {
        caption.textContent = '';
        ul.appendChild(emptyState('Tudo conta: até levantar da cama 💜'));
        return;
    }
    caption.textContent = today.length === 1
        ? 'Hoje você já fez 1 coisa 💜'
        : `Hoje você já fez ${today.length} coisas 💜`;
    today.forEach(e => ul.appendChild(doneItem(e)));
}

function addDirectDone() {
    const input = $('done-input');
    const text = input.value.trim();
    if (!text) { input.focus(); return; }

    let dayId = $('done-retro-date').value || currentDay;
    if (dayId > currentDay) dayId = currentDay;

    state.done.push({
        id: newId(),
        dayId,
        text,
        color: state.prefs.doneColor,
        createdAt: Date.now()
    });
    saveState();

    input.value = '';
    showToast(dayId === currentDay ? 'Registrado! ✨' : `Registrado em ${shortLabel(dayId)} ✨`);
    $('done-retro-date').value = currentDay;
    updateRetroDateLabel();
    renderTodayDoneList();
}

/* ---------- Filtro por texto solto ---------- */

// Ignora maiúsculas e acentos: "hamburguer" acha "Hambúrguer"
function normalize(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

function matches(text, query) {
    return normalize(text).includes(query);
}

function currentQuery() {
    return normalize($('calendar-filter').value);
}

/* ---------- CALENDAR ---------- */

function renderCalendar() {
    if (calendarView === 'month') renderMonth();
    else renderDay();
    renderFilterSummary();
}

function renderMonth() {
    const grid = $('calendar-days-grid');
    grid.innerHTML = '';

    const first = new Date(calYear, calMonth, 1);
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const title = `${fmtMonthName.format(first)} ${calYear}`;
    $('calendar-month-title').textContent = title;

    const query = currentQuery();

    // Agrupa registros por dia
    const byDay = {};
    state.done.forEach(e => { (byDay[e.dayId] = byDay[e.dayId] || []).push(e); });

    // Espaços vazios antes do dia 1 (domingo = 0)
    for (let i = 0; i < first.getDay(); i++) {
        const blank = document.createElement('div');
        blank.className = 'calendar-day blank';
        grid.appendChild(blank);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dayId = `${calYear}-${pad(calMonth + 1)}-${pad(day)}`;
        const entries = byDay[dayId] || [];

        const cell = document.createElement('button');
        cell.className = 'calendar-day';
        if (dayId === currentDay) cell.classList.add('today');
        if (dayId > currentDay) cell.classList.add('future');

        const num = document.createElement('span');
        num.className = 'day-num';
        num.textContent = day;
        cell.appendChild(num);

        if (query) {
            if (entries.some(e => matches(e.text, query))) cell.classList.add('highlight-filter');
        } else if (entries.length) {
            const dots = document.createElement('span');
            dots.className = 'day-dots';
            entries.slice(0, 3).forEach(e => {
                const dot = document.createElement('i');
                dot.style.backgroundColor = e.color;
                dots.appendChild(dot);
            });
            cell.appendChild(dots);
        }

        cell.addEventListener('click', () => showDayTasks(dayId));
        grid.appendChild(cell);
    }
}

function renderFilterSummary() {
    const box = $('filter-summary');
    const query = currentQuery();
    if (!query) { box.hidden = true; return; }

    const days = [...new Set(state.done.filter(e => matches(e.text, query)).map(e => e.dayId))].sort();
    box.hidden = false;
    box.innerHTML = '';

    if (days.length === 0) {
        box.textContent = 'Nenhum registro com essa palavra ainda.';
        return;
    }

    const past = days.filter(d => d <= currentDay);
    const last = past.length ? past[past.length - 1] : days[days.length - 1];
    const monthPrefix = `${calYear}-${pad(calMonth + 1)}`;
    const inMonth = days.filter(d => d.startsWith(monthPrefix)).length;

    const line1 = document.createElement('div');
    line1.className = 'summary-main';
    line1.textContent = `Última vez: ${relativeLabel(last)} (${shortLabel(last)}) ›`;

    const line2 = document.createElement('div');
    line2.className = 'summary-sub';
    let sub = `${days.length} dia${days.length > 1 ? 's' : ''} no total · ${inMonth} em ${fmtMonthName.format(new Date(calYear, calMonth, 1))}`;
    if (days.length >= 2) {
        const span = daysBetween(days[0], days[days.length - 1]);
        const avg = Math.round(span / (days.length - 1));
        if (avg > 0) sub += ` · em média a cada ${avg} dia${avg > 1 ? 's' : ''}`;
    }
    line2.textContent = sub;

    box.append(line1, line2);
    box.onclick = () => {
        const d = fromDayId(last);
        calYear = d.getFullYear();
        calMonth = d.getMonth();
        showDayTasks(last);
    };
}

function switchCalendarView(view) {
    calendarView = view;
    $('btn-view-month').classList.toggle('active', view === 'month');
    $('btn-view-day').classList.toggle('active', view === 'day');
    $('calendar-month-view').hidden = view !== 'month';
    $('calendar-day-view').hidden = view !== 'day';
    renderCalendar();
}

function showDayTasks(dayId) {
    selectedDay = dayId;
    switchCalendarView('day');
}

function renderDay() {
    const d = fromDayId(selectedDay);
    calYear = d.getFullYear();
    calMonth = d.getMonth();

    $('calendar-day-title').textContent =
        selectedDay === currentDay ? `Hoje, ${dayMonthLabel(selectedDay)}` : dayMonthLabel(selectedDay);
    $('btn-next-day').disabled = selectedDay >= currentDay;

    const ul = $('history-day-list');
    ul.innerHTML = '';
    const entries = sortDone(state.done.filter(e => e.dayId === selectedDay));

    if (entries.length === 0) {
        ul.appendChild(emptyState('Nenhum registro para este dia.'));
    } else {
        const query = currentQuery();
        entries.forEach(e => ul.appendChild(doneItem(e, query)));
    }
    $('btn-add-on-day').hidden = selectedDay > currentDay;
}

function changeMonth(dir) {
    calMonth += dir;
    if (calMonth < 0) { calMonth = 11; calYear--; }
    if (calMonth > 11) { calMonth = 0; calYear++; }
    renderCalendar();
}

/* ---------- Gestos no calendário ---------- */

function slideIn(node, dir) {
    node.classList.remove('slide-next', 'slide-prev');
    void node.offsetWidth; // reinicia a animação
    node.classList.add(dir > 0 ? 'slide-next' : 'slide-prev');
}

function shiftDay(dir) {
    if (dir > 0 && selectedDay >= currentDay) return; // não passa de hoje
    selectedDay = addDays(selectedDay, dir);
    renderCalendar();
    slideIn($('history-day-list'), dir);
}

function shiftMonth(dir) {
    changeMonth(dir);
    slideIn($('calendar-days-grid'), dir);
}

function toggleCalendarView() {
    switchCalendarView(calendarView === 'month' ? 'day' : 'month');
}

// Dois toques: alterna Month/Day. Deslizar (só no Day): troca de dia.
function setupCalendarGestures() {
    const area = document.querySelector('.tab-content');
    const onCalendar = () => $('tab-calendar').classList.contains('active');
    const interactive = 'button, input, a, label, li:not(.empty-state), .filter-summary';
    let start = null;
    let lastTap = null;
    let lastToggle = 0;

    // Toque duplo: no Calendar alterna Month/Day; no Done e no To Do abre o teclado para anotar
    function onDoubleTap() {
        if (onCalendar()) { toggleCalendarView(); return; }
        const input = $('tab-done').classList.contains('active') ? $('done-input') : $('todo-input');
        area.scrollTop = 0;
        input.focus();
    }

    area.addEventListener('touchstart', e => {
        if (e.touches.length !== 1) { start = null; return; }
        const t = e.touches[0];
        start = { x: t.clientX, y: t.clientY, time: Date.now(), target: e.target };
    }, { passive: true });

    area.addEventListener('touchend', e => {
        if (!start) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        const dt = Date.now() - start.time;
        const fromInput = start.target.closest('input');
        start = null;

        // Deslizar para os lados: só no modo Day
        if (onCalendar() && calendarView === 'day' && !fromInput && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 700) {
            lastTap = null;
            shiftDay(dx < 0 ? 1 : -1); // para a esquerda = próximo dia
            return;
        }

        // Toque (para detectar o toque duplo)
        if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && dt < 350) {
            if (e.target.closest(interactive)) { lastTap = null; return; }
            const now = Date.now();
            if (lastTap && now - lastTap.time < 350 &&
                Math.abs(t.clientX - lastTap.x) < 40 && Math.abs(t.clientY - lastTap.y) < 40) {
                lastTap = null;
                lastToggle = now;
                e.preventDefault();
                onDoubleTap();
            } else {
                lastTap = { time: now, x: t.clientX, y: t.clientY };
            }
        }
    });

    // No computador: duplo clique com o mouse
    area.addEventListener('dblclick', e => {
        if (Date.now() - lastToggle < 600) return;
        if (e.target.closest(interactive)) return;
        onDoubleTap();
    });
}

function goToToday() {
    const d = new Date();
    calYear = d.getFullYear();
    calMonth = d.getMonth();
    renderCalendar();
}

/* ---------- Folha (editar / backup) ---------- */

let sheetTimer;
function openSheet(buildFn) {
    clearTimeout(sheetTimer);
    const body = $('sheet-body');
    body.innerHTML = '';
    buildFn(body);
    $('sheet-backdrop').hidden = false;
    $('sheet').hidden = false;
    requestAnimationFrame(() => {
        $('sheet-backdrop').classList.add('open');
        $('sheet').classList.add('open');
    });
}

function closeSheet() {
    $('sheet-backdrop').classList.remove('open');
    $('sheet').classList.remove('open');
    sheetTimer = setTimeout(() => {
        $('sheet-backdrop').hidden = true;
        $('sheet').hidden = true;
    }, 250);
}

function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    Object.entries(props).forEach(([k, v]) => {
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v);
    });
    children.forEach(c => node.appendChild(c));
    return node;
}

function colorRow(initial, onPick) {
    const row = el('div', { class: 'sheet-colors' });
    let current = initial;
    PALETTE.forEach(color => {
        const b = el('button', { class: 'color-opt', 'aria-label': `Cor ${color}` });
        b.style.backgroundColor = color;
        if (color === current) b.classList.add('selected');
        b.addEventListener('click', () => {
            current = color;
            row.querySelectorAll('.color-opt').forEach(x => x.classList.remove('selected'));
            b.classList.add('selected');
            onPick(color);
        });
        row.appendChild(b);
    });
    return row;
}

function deleteButton(onConfirm) {
    let armed = false;
    const btn = el('button', { class: 'danger-btn', text: 'Apagar' });
    btn.addEventListener('click', () => {
        if (!armed) {
            armed = true;
            btn.textContent = 'Toque de novo para apagar';
            btn.classList.add('armed');
            setTimeout(() => {
                armed = false;
                btn.textContent = 'Apagar';
                btn.classList.remove('armed');
            }, 3000);
            return;
        }
        onConfirm();
    });
    return btn;
}

function openEditTodo(id, draft) {
    const task = state.todos.find(t => t.id === id);
    if (!task) return;
    draft = draft || { text: task.text, color: task.color, repeat: task.repeat };

    openSheet(body => {
        body.appendChild(el('h2', { class: 'sheet-title', text: 'Editar lembrete' }));
        const input = el('input', { type: 'text', value: draft.text, class: 'sheet-input' });
        input.addEventListener('input', () => { draft.text = input.value; });
        body.appendChild(input);
        body.appendChild(colorRow(draft.color, c => { draft.color = c; }));

        const chip = el('button', { class: 'repeat-chip wide-chip' + (draft.repeat ? ' on' : '') });
        chip.innerHTML = REPEAT_ICON;
        chip.appendChild(el('span', { text: repeatSentence(draft.repeat) }));
        chip.addEventListener('click', () => openRepeatSheet(
            draft.repeat,
            r => { draft.repeat = r; openEditTodo(id, draft); },
            () => openEditTodo(id, draft)
        ));
        body.appendChild(chip);

        if (isSleeping(task)) {
            body.appendChild(el('button', {
                class: 'ghost-btn', text: 'Mostrar de novo agora',
                onclick: () => {
                    task.hiddenUntil = null;
                    saveState(); closeSheet(); renderTodoList();
                }
            }));
        }

        body.appendChild(el('div', { class: 'sheet-actions' }, [
            deleteButton(() => {
                state.todos = state.todos.filter(t => t.id !== id);
                saveState(); closeSheet(); renderTodoList();
                showToast('Lembrete apagado');
            }),
            el('button', {
                class: 'primary-btn', text: 'Salvar',
                onclick: () => {
                    const text = input.value.trim();
                    if (!text) { input.focus(); return; }
                    const changed = JSON.stringify(task.repeat) !== JSON.stringify(draft.repeat);
                    task.text = text;
                    task.color = draft.color;
                    task.repeat = draft.repeat;
                    if (changed) task.hiddenUntil = initialHidden(task.repeat);
                    saveState(); closeSheet(); renderTodoList();
                }
            })
        ]));
    });
}

function openEditDone(id) {
    const entry = state.done.find(e => e.id === id);
    if (!entry) return;
    let color = entry.color;

    openSheet(body => {
        body.appendChild(el('h2', { class: 'sheet-title', text: 'Editar registro' }));
        const input = el('input', { type: 'text', value: entry.text, class: 'sheet-input' });
        body.appendChild(input);
        body.appendChild(colorRow(color, c => { color = c; }));

        let pickedDay = entry.dayId;
        body.appendChild(el('div', { class: 'sheet-date' }, [
            el('span', { text: 'Quando fez?' }),
            dateButton(entry.dayId, { max: currentDay, title: 'Quando fez?' }, v => { pickedDay = v; })
        ]));

        body.appendChild(el('div', { class: 'sheet-actions' }, [
            deleteButton(() => {
                state.done = state.done.filter(e => e.id !== id);
                saveState(); closeSheet(); refreshDoneViews();
                showToast('Registro apagado');
            }),
            el('button', {
                class: 'primary-btn', text: 'Salvar',
                onclick: () => {
                    const text = input.value.trim();
                    if (!text) { input.focus(); return; }
                    entry.text = text;
                    entry.color = color;
                    if (pickedDay && pickedDay <= currentDay) entry.dayId = pickedDay;
                    saveState(); closeSheet(); refreshDoneViews();
                }
            })
        ]));
    });
}

function openAddOnDay(dayId) {
    let color = state.prefs.doneColor;
    openSheet(body => {
        body.appendChild(el('h2', { class: 'sheet-title', text: `O que você fez em ${dayMonthLabel(dayId)}?` }));
        const input = el('input', { type: 'text', class: 'sheet-input', placeholder: 'Ex.: lavei o cabelo' });
        body.appendChild(input);
        body.appendChild(colorRow(color, c => { color = c; }));
        body.appendChild(el('div', { class: 'sheet-actions' }, [
            el('button', { class: 'ghost-btn', text: 'Cancelar', onclick: closeSheet }),
            el('button', {
                class: 'primary-btn', text: 'Registrar',
                onclick: () => {
                    const text = input.value.trim();
                    if (!text) { input.focus(); return; }
                    state.done.push({ id: newId(), dayId, text, color, createdAt: Date.now() });
                    saveState(); closeSheet(); refreshDoneViews();
                    showToast('Registrado! ✨');
                }
            })
        ]));
        setTimeout(() => input.focus(), 260);
    });
}

function refreshDoneViews() {
    renderTodayDoneList();
    if ($('tab-calendar').classList.contains('active')) renderCalendar();
}

/* ---------- Backup ---------- */

/* ---------- Ajustes: tema e tamanho da letra ---------- */

// Tamanhos de letra disponíveis (em px); 16 é o padrão
const FONT_STEPS = [13, 14, 15, 16, 17, 18, 19, 20, 22];
const OLD_FONT = { s: 14, m: 16, l: 18, xl: 20 };

function currentFontPx() {
    const f = state.prefs.fontSize;
    if (typeof f === 'number') return f;
    return OLD_FONT[f] || 16;
}
const THEMES = [['light', 'Claro'], ['dark', 'Escuro'], ['auto', 'Automático']];
const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function applyPrefs() {
    const root = document.documentElement;
    let theme = state.prefs.theme || 'light';
    if (theme === 'auto') theme = darkQuery && darkQuery.matches ? 'dark' : 'light';
    root.dataset.theme = theme;
    root.style.fontSize = currentFontPx() + 'px';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#10182b' : '#ffffff');
}

if (darkQuery) {
    const onSystemTheme = () => { if (state.prefs.theme === 'auto') applyPrefs(); };
    if (darkQuery.addEventListener) darkQuery.addEventListener('change', onSystemTheme);
    else if (darkQuery.addListener) darkQuery.addListener(onSystemTheme);
}

function segmentedSetting(options, current, onPick, renderLabel) {
    const seg = el('div', { class: 'segmented settings-seg' });
    options.forEach(([value, label], i) => {
        const b = el('button', { class: 'seg-btn' + (value === current ? ' active' : ''), 'aria-label': label });
        if (renderLabel) renderLabel(b, value, label, i); else b.textContent = label;
        b.addEventListener('click', () => {
            seg.querySelectorAll('.seg-btn').forEach(x => x.classList.remove('active'));
            b.classList.add('active');
            onPick(value, label);
        });
        seg.appendChild(b);
    });
    return seg;
}

function openSettings() {
    openSheet(body => {
        body.appendChild(el('h2', { class: 'sheet-title', text: 'Ajustes' }));

        // Tamanho da letra: A− / A+
        const minus = el('button', { class: 'font-step', 'aria-label': 'Diminuir letra' }, [
            el('span', { class: 'font-sample small', text: 'A' }), el('span', { class: 'font-sign', text: '−' })
        ]);
        const plus = el('button', { class: 'font-step', 'aria-label': 'Aumentar letra' }, [
            el('span', { class: 'font-sample big', text: 'A' }), el('span', { class: 'font-sign', text: '+' })
        ]);
        const value = el('span', { class: 'font-value' });
        function paintFont() {
            const px = currentFontPx();
            let i = FONT_STEPS.indexOf(px);
            if (i < 0) i = FONT_STEPS.indexOf(16);
            value.textContent = `${Math.round(px / 16 * 100)}%`;
            minus.disabled = i <= 0;
            plus.disabled = i >= FONT_STEPS.length - 1;
        }
        function stepFont(dir) {
            let i = FONT_STEPS.indexOf(currentFontPx());
            if (i < 0) i = FONT_STEPS.indexOf(16);
            i = Math.max(0, Math.min(FONT_STEPS.length - 1, i + dir));
            state.prefs.fontSize = FONT_STEPS[i];
            saveState(); applyPrefs(); paintFont();
        }
        minus.addEventListener('click', () => stepFont(-1));
        plus.addEventListener('click', () => stepFont(1));
        paintFont();
        body.appendChild(el('div', { class: 'settings-head' }, [
            el('div', { class: 'setting-title', text: 'Tamanho da letra' })
        ]));
        body.appendChild(el('div', { class: 'font-stepper' }, [minus, value, plus]));

        // Tema
        body.appendChild(el('div', { class: 'settings-head' }, [
            el('div', { class: 'setting-title', text: 'Tema' })
        ]));
        body.appendChild(segmentedSetting(THEMES, state.prefs.theme || 'light', value => {
            state.prefs.theme = value;
            saveState(); applyPrefs();
        }));
        body.appendChild(el('p', { class: 'setting-sub', text: 'No automático, o app segue o modo claro ou escuro do celular.' }));

        // Backup
        body.appendChild(el('div', { class: 'settings-head settings-divider' }, [
            el('div', { class: 'setting-title', text: 'Backup' })
        ]));
        body.appendChild(el('p', {
            class: 'sheet-text',
            text: 'Seus registros ficam guardados só neste celular. ' +
                  'Salve um backup de vez em quando: se limpar os dados do navegador ou trocar de celular, é com ele que você recupera tudo.'
        }));
        body.appendChild(el('button', { class: 'primary-btn wide', text: '⬇ Salvar backup', onclick: exportBackup }));
        body.appendChild(el('button', {
            class: 'ghost-btn wide', text: '⬆ Restaurar de um backup',
            onclick: () => $('import-file').click()
        }));
    });
}

function exportBackup() {
    const data = JSON.stringify({ app: 'Memento', version: 1, exportedAt: new Date().toISOString(), ...state }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `memento-backup-${todayId()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast('Backup salvo nos Downloads 💾');
}

function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const data = JSON.parse(reader.result);
            if (!Array.isArray(data.done) || !Array.isArray(data.todos)) throw new Error('formato');

            // Junta com o que já existe, sem duplicar
            const doneIds = new Set(state.done.map(e => e.id));
            const todoIds = new Set(state.todos.map(t => t.id));
            let added = 0;
            data.done.forEach(e => {
                if (e && e.id && e.dayId && e.text && !doneIds.has(e.id)) { state.done.push(e); added++; }
            });
            data.todos.forEach(t => {
                if (t && t.id && t.text && !todoIds.has(t.id)) { state.todos.push(t); added++; }
            });
            saveState();
            closeSheet();
            renderAll();
            showToast(added ? `Backup restaurado: ${added} itens ✨` : 'Nada novo nesse backup');
        } catch (e) {
            showToast('Esse arquivo não parece um backup do Memento');
        }
    };
    reader.readAsText(file);
}

/* ---------- Util ---------- */

function emptyState(text) {
    const li = document.createElement('li');
    li.className = 'empty-state';
    li.textContent = text;
    return li;
}

function renderAll() {
    renderTodayLabels();
    renderTodoList();
    renderTodayDoneList();
    renderCalendar();
}

/* ---------- Ligações ---------- */

function init() {
    buildColorDropdown('todo');
    buildColorDropdown('done');
    $('todo-color-preview').style.backgroundColor = state.prefs.todoColor;
    $('done-color-preview').style.backgroundColor = state.prefs.doneColor;

    document.querySelectorAll('.tab-btn').forEach(btn =>
        btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

    document.querySelectorAll('[data-color-for]').forEach(btn =>
        btn.addEventListener('click', (e) => { e.stopPropagation(); toggleColorMenu(btn.dataset.colorFor); }));
    document.addEventListener('click', closeColorMenus);

    $('btn-add-todo').addEventListener('click', addTodo);
    $('todo-input').addEventListener('keydown', e => { if (e.key === 'Enter') addTodo(); });

    $('btn-add-done').addEventListener('click', addDirectDone);
    $('done-input').addEventListener('keydown', e => { if (e.key === 'Enter') addDirectDone(); });
    $('date-btn').addEventListener('click', () => {
        openDatePicker($('done-retro-date').value || currentDay, { max: currentDay, title: 'Quando fez?' }, v => {
            $('done-retro-date').value = v;
            updateRetroDateLabel();
        });
    });

    $('recurring-label').addEventListener('click', () => { showRecurring = !showRecurring; renderTodoList(); });

    renderRepeatChip();
    $('todo-repeat-btn').addEventListener('click', () => openRepeatSheet(newTodoRepeat, r => {
        newTodoRepeat = r;
        renderRepeatChip();
        closeSheet();
    }));

    $('calendar-filter').addEventListener('input', renderCalendar);
    $('btn-view-month').addEventListener('click', () => switchCalendarView('month'));
    $('btn-view-day').addEventListener('click', () => switchCalendarView('day'));
    $('btn-prev-month').addEventListener('click', () => shiftMonth(-1));
    $('btn-next-month').addEventListener('click', () => shiftMonth(1));
    $('calendar-month-title').addEventListener('click', goToToday);
    $('btn-prev-day').addEventListener('click', () => shiftDay(-1));
    $('btn-next-day').addEventListener('click', () => shiftDay(1));
    setupCalendarGestures();
    $('btn-add-on-day').addEventListener('click', () => openAddOnDay(selectedDay));

    $('btn-settings').addEventListener('click', openSettings);
    $('import-file').addEventListener('change', e => {
        const file = e.target.files[0];
        if (file) importBackup(file);
        e.target.value = '';
    });

    $('sheet-backdrop').addEventListener('click', closeSheet);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDayChange(); });
    setInterval(checkDayChange, 60 * 1000);

    applyPrefs();
    renderAll();

    // Abre na última aba usada
    let lastTab = 'done';
    try { lastTab = localStorage.getItem(TAB_KEY) || 'done'; } catch (e) {}
    if (!['done', 'todo', 'calendar'].includes(lastTab)) lastTab = 'done';
    switchTab(lastTab);
}

init();

/* ---------- Funciona offline / instalável ---------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW não registrado', err));
    });
}
