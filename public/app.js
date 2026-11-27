const full_day_bonus = 50;
const google_client_id = 'YOUR_GOOGLE_CLIENT_ID_HERE';

function get_local_today_iso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

let today_iso = get_local_today_iso();

const months_meta = [
    { year: 2026, month: 9,  key: '2026-10', name: 'October 2026',  sub: 'Ashwin – Kartika',       days: 31, start_dow: 4 },
    { year: 2026, month: 10, key: '2026-11', name: 'November 2026', sub: 'Kartika – Margashirsha', days: 30, start_dow: 0 },
    { year: 2026, month: 11, key: '2026-12', name: 'December 2026', sub: 'Margashirsha – Pausha',  days: 31, start_dow: 2 },
    { year: 2027, month: 0,  key: '2027-01', name: 'January 2027',  sub: 'Pausha – Magha',         days: 31, start_dow: 5 }
];

function get_initial_month_index(iso) {
    const prefix = String(iso || '').slice(0, 7);
    const idx = months_meta.findIndex((m) => m.key === prefix);
    return idx >= 0 ? idx : 1;
}

const tithi_names = [
    'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
    'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
    'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima'
];

const krishna_tithi_names = [
    'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
    'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
    'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya'
];

const special_lunar_events = {
    '2026-10-06': { title: 'Indira Ekadashi', special: 'ekadashi', parana: 'Oct 7, 06:04 AM – 09:28 AM', note: 'Vaishnava Indira Ekadashi Vrata. Fast from grains and beans.' },
    '2026-10-10': { title: 'Amavasya (New Moon)', special: 'amavasya', note: 'New Moon day. Auspicious for charity and lamp offerings.' },
    '2026-10-22': { title: 'Pasankusha Ekadashi', special: 'ekadashi', parana: 'Oct 23, 06:12 AM – 09:32 AM', note: 'Vaishnava Pasankusha Ekadashi Vrata during Kartika.' },
    '2026-10-25': { title: 'Sharad Purnima', special: 'purnima', note: 'Full Moon night. Auspicious evening Kirtan and meditation.' },

    '2026-11-05': { title: 'Rama Ekadashi', special: 'ekadashi', parana: 'Nov 6, 06:22 AM – 09:38 AM', note: 'Vaishnava Rama Ekadashi Vrata. Abstain from grains & beans.' },
    '2026-11-09': { title: 'Amavasya (New Moon)', special: 'amavasya', note: 'Kartika Amavasya. Lamp offerings and charity.' },
    '2026-11-20': { title: 'Utpanna Ekadashi', special: 'ekadashi', parana: 'Nov 21, 06:34 AM – 09:42 AM', note: 'Vaishnava Ekadashi Vrata. Complete fast or Sattvic non-grain diet.' },
    '2026-11-24': { title: 'Kartika Purnima', special: 'purnima', note: 'Full Moon day. Culmination of Kartika Vrata.' },
    '2026-11-26': { title: 'Shukla Shashthi', special: null, note: 'Complete all daily habits to earn +50 pts bonus and keep your streak alive.' },

    '2026-12-04': { title: 'Mokshada Ekadashi', special: 'ekadashi', parana: 'Dec 5, 06:44 AM – 09:50 AM', note: 'Vaishnava Mokshada Ekadashi & Gita Jayanti observance.' },
    '2026-12-09': { title: 'Amavasya (New Moon)', special: 'amavasya', note: 'Margashirsha Amavasya. Quiet introspection and Japa.' },
    '2026-12-20': { title: 'Saphala Ekadashi', special: 'ekadashi', parana: 'Dec 21, 06:53 AM – 09:58 AM', note: 'Vaishnava Saphala Ekadashi Vrata.' },
    '2026-12-23': { title: 'Margashirsha Purnima', special: 'purnima', note: 'Full Moon day. Evening reading and Kirtan.' },

    '2027-01-03': { title: 'Putrada Ekadashi', special: 'ekadashi', parana: 'Jan 4, 06:57 AM – 10:03 AM', note: 'Pausha Putrada Ekadashi Vrata.' },
    '2027-01-07': { title: 'Amavasya (New Moon)', special: 'amavasya', note: 'Pausha Amavasya. Auspicious for charity and Tulasi seva.' },
    '2027-01-18': { title: 'Shattila Ekadashi', special: 'ekadashi', parana: 'Jan 19, 06:55 AM – 10:04 AM', note: 'Vaishnava Shattila Ekadashi Vrata.' },
    '2027-01-22': { title: 'Pausha Purnima', special: 'purnima', note: 'Full Moon day.' }
};

let auth_token = localStorage.getItem('strive_token') || null;
let is_signup_mode = false;

let app_state = {
    profile: { display_name: 'striver', email: '' },
    challenge: {
        title: '30-day discipline challenge',
        start_date: '2026-11-01',
        end_date: '2026-11-30',
        open_ended: false
    },
    notifications: {
        ekadashi: true,
        parana: true,
        moon: true,
        daily_nudge: true
    },
    tasks: [],
    logs_by_date: {},
    active_checklist_date: today_iso,
    selected_calendar_date: today_iso,
    current_month_index: get_initial_month_index(today_iso)
};

function sync_current_date() {
    const live_today = get_local_today_iso();
    if (live_today !== today_iso) {
        const previous_today = today_iso;
        today_iso = live_today;
        if (!app_state.active_checklist_date || app_state.active_checklist_date === previous_today) {
            app_state.active_checklist_date = live_today;
        }
        if (!app_state.selected_calendar_date || app_state.selected_calendar_date === previous_today) {
            app_state.selected_calendar_date = live_today;
        }
        app_state.current_month_index = get_initial_month_index(live_today);
    }
}

// ==================== API HELPER ====================
async function api_request(url, method = 'GET', body = null) {
    const headers = { 'Content-Type': 'application/json' };
    if (auth_token) {
        headers['Authorization'] = `Bearer ${auth_token}`;
    }

    const response = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : null
    });

    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error || 'request failed');
    }
    return data;
}

// ==================== AUTHENTICATION ====================
window.addEventListener('DOMContentLoaded', async () => {
    sync_current_date();
    set_auth_mode(false);

    if (auth_token) {
        try {
            await load_app_state();
            show_main_app();
        } catch {
            handle_sign_out();
        }
    }

    init_google_signin();
    setTimeout(init_google_signin, 600);
    if (window.lucide) lucide.createIcons();
});

function show_main_app() {
    sync_current_date();
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('main-app').classList.remove('hidden');
    render_all();
}

window.set_auth_mode = function (signup) {
    is_signup_mode = Boolean(signup);
    document.getElementById('auth-error-box').classList.add('hidden');
    document.getElementById('signup-name-field').classList.toggle('hidden', !is_signup_mode);
    document.getElementById('auth-heading').textContent = is_signup_mode ? 'Create Account' : 'Welcome Back';
    document.getElementById('auth-subheading').textContent = is_signup_mode
        ? 'Create a new account to save your habits and lunar logs in SQLite.'
        : 'Sign in to sync your habits, points, and lunar logs.';
    document.getElementById('email-submit-btn').textContent = is_signup_mode ? 'Create Account' : 'Sign In';

    const signin_tab = document.getElementById('tab-signin-btn');
    const signup_tab = document.getElementById('tab-signup-btn');
    if (is_signup_mode) {
        signup_tab.className = 'py-2 rounded-xl text-xs font-bold bg-white text-slate-900 shadow-xs transition';
        signin_tab.className = 'py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-900 transition';
    } else {
        signin_tab.className = 'py-2 rounded-xl text-xs font-bold bg-white text-slate-900 shadow-xs transition';
        signup_tab.className = 'py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-900 transition';
    }

    document.getElementById('toggle-auth-mode-btn').innerHTML = is_signup_mode
        ? 'Already have an account? <span class="underline font-bold">Sign in</span>'
        : 'Don\'t have an account? <span class="underline font-bold">Create a new account</span>';
};

window.toggle_auth_mode = function () {
    set_auth_mode(!is_signup_mode);
};

window.handle_auth_submit = async function (event) {
    event.preventDefault();
    const err_box = document.getElementById('auth-error-box');
    err_box.classList.add('hidden');

    const name = document.getElementById('auth-name-input').value.trim();
    const email = document.getElementById('auth-email-input').value.trim();
    const password = document.getElementById('auth-password-input').value;

    try {
        const endpoint = is_signup_mode ? '/api/auth/register' : '/api/auth/login';
        const data = await api_request(endpoint, 'POST', { name, email, password });
        auth_token = data.token;
        localStorage.setItem('strive_token', auth_token);
        await load_app_state();
        show_main_app();
    } catch (err) {
        document.getElementById('auth-error-text').textContent = err.message;
        err_box.classList.remove('hidden');
    }
};

window.handle_google_credential = async function (response) {
    const err_box = document.getElementById('auth-error-box');
    err_box.classList.add('hidden');

    try {
        const data = await api_request('/api/auth/google', 'POST', {
            credential: response.credential
        });
        auth_token = data.token;
        localStorage.setItem('strive_token', auth_token);
        await load_app_state();
        show_main_app();
    } catch (err) {
        document.getElementById('auth-error-text').textContent = err.message;
        err_box.classList.remove('hidden');
    }
};

window.handle_google_fallback_click = function () {
    const err_box = document.getElementById('auth-error-box');
    document.getElementById('auth-error-text').textContent =
        'Add your Google OAuth Client ID in app.js and server.js to enable Continue with Google.';
    err_box.classList.remove('hidden');
};

function init_google_signin() {
    const btn_el = document.getElementById('google-signin-btn');
    const fallback_btn = document.getElementById('google-fallback-btn');
    if (!btn_el) return;

    const has_valid_client_id = google_client_id && !google_client_id.startsWith('YOUR_GOOGLE_CLIENT_ID');
    if (!has_valid_client_id) {
        if (fallback_btn) fallback_btn.classList.remove('hidden');
        return;
    }

    if (!window.google?.accounts?.id) {
        if (fallback_btn) fallback_btn.classList.remove('hidden');
        return;
    }

    if (fallback_btn) fallback_btn.classList.add('hidden');
    window.google.accounts.id.initialize({
        client_id: google_client_id,
        callback: window.handle_google_credential
    });

    window.google.accounts.id.renderButton(btn_el, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: 320
    });
}

window.handle_sign_out = function () {
    auth_token = null;
    localStorage.removeItem('strive_token');
    document.getElementById('main-app').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
    set_auth_mode(false);
    init_google_signin();
};

async function load_app_state() {
    const state = await api_request('/api/state');
    app_state.profile = state.profile || app_state.profile;
    app_state.challenge = { ...app_state.challenge, ...(state.challenge || {}) };
    app_state.notifications = { ...app_state.notifications, ...(state.notifications || {}) };
    app_state.tasks = Array.isArray(state.tasks) ? state.tasks : [];
    app_state.logs_by_date = state.logs_by_date || {};
    sync_current_date();
}

// ==================== DATE & LUNAR HELPERS ====================
function parse_iso_date(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
}

function format_iso_date(date_obj) {
    const y = date_obj.getFullYear();
    const m = String(date_obj.getMonth() + 1).padStart(2, '0');
    const d = String(date_obj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function format_display_date(iso) {
    const date_obj = parse_iso_date(iso);
    const formatted = date_obj.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
    });
    return iso === today_iso ? `${formatted} (Today)` : `${formatted}, ${date_obj.getFullYear()}`;
}

function add_days_to_iso(iso, days_to_add) {
    const d = parse_iso_date(iso);
    d.setDate(d.getDate() + days_to_add);
    return format_iso_date(d);
}

function diff_days_inclusive(start_iso, end_iso) {
    const s = parse_iso_date(start_iso);
    const e = parse_iso_date(end_iso);
    return Math.max(1, Math.round((e - s) / 86400000) + 1);
}

function get_lunar_info(iso) {
    if (special_lunar_events[iso]) {
        const ev = special_lunar_events[iso];
        const is_krishna = ev.title.includes('Krishna') || ev.title.includes('Amavasya') || ev.title.includes('Rama') || ev.title.includes('Indira') || ev.title.includes('Mokshada') || ev.title.includes('Putrada');
        return {
            tithi: ev.title,
            paksha: is_krishna ? 'Krishna' : 'Shukla',
            special: ev.special || null,
            parana: ev.parana || null,
            note: ev.note || null
        };
    }

    const anchor = parse_iso_date('2026-11-10');
    const current = parse_iso_date(iso);
    const diff_days = Math.round((current - anchor) / 86400000);
    const cycle_day = ((diff_days % 30) + 30) % 30;

    if (cycle_day < 15) {
        const name = tithi_names[cycle_day];
        return {
            tithi: `Shukla ${name}`,
            paksha: 'Shukla',
            special: name === 'Purnima' ? 'purnima' : null,
            parana: null,
            note: null
        };
    }

    const name = krishna_tithi_names[cycle_day - 15];
    return {
        tithi: `Krishna ${name}`,
        paksha: 'Krishna',
        special: name === 'Amavasya' ? 'amavasya' : null,
        parana: null,
        note: null
    };
}

// ==================== POINTS & STREAK ENGINE ====================
function get_date_stats(iso) {
    const log = app_state.logs_by_date[iso];
    const raw_ids = log?.completed_task_ids || [];
    const valid_ids = raw_ids.filter((id) => app_state.tasks.some((t) => t.id === id));
    const task_pts = app_state.tasks
        .filter((t) => valid_ids.includes(t.id))
        .reduce((sum, t) => sum + Number(t.points || 0), 0);
    const all_done = app_state.tasks.length > 0 && valid_ids.length === app_state.tasks.length;
    const bonus = all_done ? full_day_bonus : 0;

    return {
        done_ids: valid_ids,
        done_count: valid_ids.length,
        total_count: app_state.tasks.length,
        total_pts: task_pts + bonus,
        all_done
    };
}

function calculate_wallet_and_streak() {
    let total_wallet_pts = 0;
    Object.keys(app_state.logs_by_date).forEach((iso) => {
        total_wallet_pts += get_date_stats(iso).total_pts;
    });

    let streak = 0;
    let cursor = today_iso;
    if (!get_date_stats(today_iso).all_done) {
        cursor = add_days_to_iso(today_iso, -1);
    }
    while (get_date_stats(cursor).all_done) {
        streak += 1;
        cursor = add_days_to_iso(cursor, -1);
    }

    return { total_wallet_pts, streak };
}

// ==================== RENDERING ====================
function render_all() {
    sync_current_date();
    const { total_wallet_pts, streak } = calculate_wallet_and_streak();
    const wallet_el = document.getElementById('points-wallet');
    const streak_el = document.getElementById('header-streak-count');
    if (wallet_el) wallet_el.textContent = total_wallet_pts.toLocaleString();
    if (streak_el) streak_el.textContent = streak;

    render_challenge_banner();
    render_checklist();
    render_calendar();
    render_date_detail(app_state.selected_calendar_date);

    if (window.lucide) lucide.createIcons();
}

function render_challenge_banner() {
    const ch = app_state.challenge;
    const start_date = ch.start_date || '2026-11-01';
    const end_date = ch.end_date || '2026-11-30';
    const total_days = diff_days_inclusive(start_date, end_date);
    const elapsed_days = Math.min(total_days, Math.max(1, diff_days_inclusive(start_date, today_iso)));
    const pct = Math.min(100, Math.round((elapsed_days / total_days) * 100));

    document.getElementById('challenge-title').textContent = ch.title;
    document.getElementById('challenge-range-badge').textContent = `${start_date} – ${end_date}`;
    document.getElementById('challenge-day-label').textContent = `Day ${elapsed_days} of ${total_days}`;
    document.getElementById('challenge-percent-label').textContent = `${pct}%`;
    document.getElementById('challenge-progress-bar').style.width = `${pct}%`;
}

function render_checklist() {
    const iso = app_state.active_checklist_date;
    const stats = get_date_stats(iso);
    const date_label = document.getElementById('active-checklist-date-label');
    if (date_label) {
        date_label.textContent = format_display_date(iso);
    }

    document.getElementById('today-completion-text').textContent = `${stats.done_count} of ${stats.total_count} Done`;
    document.getElementById('today-points-earned').textContent = `+${stats.total_pts} pts`;

    const container = document.getElementById('task-list-container');
    if (!app_state.tasks.length) {
        container.innerHTML = `<p class="text-xs text-slate-400 text-center py-4">No daily habits yet. Click "+ Add Habit" to create one.</p>`;
        return;
    }

    container.innerHTML = app_state.tasks.map((task, idx) => {
        const is_done = stats.done_ids.includes(task.id);
        return `
            <div class="bg-slate-50 rounded-2xl p-3 border ${is_done ? 'border-emerald-300 bg-emerald-50/50' : 'border-slate-200'} flex items-center justify-between gap-2">
                <button type="button" onclick="toggle_task_completion(${task.id})" class="flex items-center gap-3 flex-1 text-left min-w-0">
                    <div class="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${is_done ? 'bg-emerald-500 text-white' : 'border-2 border-slate-300 bg-white'}">
                        ${is_done ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>' : ''}
                    </div>
                    <div class="min-w-0">
                        <p class="text-xs font-semibold ${is_done ? 'line-through text-slate-400' : 'text-slate-800'} truncate">${escape_html(task.title)}</p>
                        <span class="text-[10px] font-bold text-amber-600">+${task.points} pts</span>
                    </div>
                </button>
                <div class="flex items-center gap-0.5 shrink-0">
                    <button type="button" onclick="move_task_order(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} class="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-25"><i data-lucide="chevron-up" class="w-3.5 h-3.5"></i></button>
                    <button type="button" onclick="move_task_order(${idx}, 1)" ${idx === app_state.tasks.length - 1 ? 'disabled' : ''} class="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-25"><i data-lucide="chevron-down" class="w-3.5 h-3.5"></i></button>
                    <button type="button" onclick="open_task_editor_modal(${task.id})" class="p-1.5 text-slate-400 hover:text-indigo-600"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                    <button type="button" onclick="delete_task(${task.id})" class="p-1.5 text-slate-400 hover:text-rose-600"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </div>
            </div>
        `;
    }).join('');
}

function render_calendar() {
    const meta = months_meta[app_state.current_month_index];
    document.getElementById('current-month-title').textContent = meta.name;
    document.getElementById('current-month-subtitle').textContent = meta.sub;
    document.getElementById('prev-month-btn').disabled = app_state.current_month_index === 0;
    document.getElementById('next-month-btn').disabled = app_state.current_month_index === months_meta.length - 1;

    let cells = '';
    for (let i = 0; i < meta.start_dow; i++) {
        cells += `<div class="min-h-[54px]"></div>`;
    }

    for (let d = 1; d <= meta.days; d++) {
        const iso = `${meta.key}-${String(d).padStart(2, '0')}`;
        const info = get_lunar_info(iso);
        const stats = get_date_stats(iso);
        const is_selected = iso === app_state.selected_calendar_date;
        const is_today = iso === today_iso;
        const is_ekadashi = info.special === 'ekadashi';

        let box_style = 'bg-slate-50 border-slate-200 hover:bg-slate-100';
        if (is_selected) box_style = 'ring-2 ring-indigo-600 border-indigo-500 bg-indigo-50';
        else if (is_ekadashi) box_style = 'bg-amber-50 border-amber-400 ekadashi-glow';
        else if (is_today) box_style = 'bg-slate-900 text-white border-slate-900';

        cells += `
            <div onclick="select_calendar_date('${iso}')" class="p-1.5 rounded-xl border text-center cursor-pointer min-h-[54px] flex flex-col justify-between transition ${box_style}">
                <div class="flex justify-between items-center text-xs font-extrabold px-0.5">
                    <span>${d}</span>
                    ${stats.all_done ? '<span class="w-4 h-4 rounded-full bg-emerald-500 text-white text-[9px] flex items-center justify-center">✓</span>' : (is_ekadashi ? '<span class="text-amber-600 text-[10px]">✦</span>' : '')}
                </div>
                <span class="text-[9px] truncate ${is_ekadashi ? 'text-amber-800 font-bold' : (is_today && !is_selected ? 'text-amber-200' : 'text-slate-500')}">${info.tithi}</span>
            </div>
        `;
    }

    document.getElementById('calendar-months-container').innerHTML = `
        <div class="grid grid-cols-7 text-center text-[10px] font-bold text-slate-400 uppercase mb-1.5">
            <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
        </div>
        <div class="grid grid-cols-7 gap-1.5">${cells}</div>
    `;
}

function render_date_detail(iso) {
    const info = get_lunar_info(iso);
    const stats = get_date_stats(iso);

    document.getElementById('date-detail-card').innerHTML = `
        <div class="flex justify-between items-start gap-2">
            <div>
                <span class="text-xs font-bold text-slate-400">${iso}</span>
                <h4 class="font-display font-extrabold text-lg text-slate-900">${escape_html(info.tithi)}</h4>
            </div>
            <button type="button" onclick="open_date_in_checklist('${iso}')" class="text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-3 py-2 rounded-xl transition">Edit Checklist →</button>
        </div>
        ${info.parana ? `<p class="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">Parana Window: ${escape_html(info.parana)}</p>` : ''}
        <p class="text-xs text-slate-600">${escape_html(info.note || 'Complete your daily checklist to build your streak.')}</p>
        <p class="text-xs font-bold text-emerald-600">${stats.done_count}/${stats.total_count} Habits Completed • +${stats.total_pts} pts</p>
    `;
}

// ==================== USER ACTIONS (SYNCED TO SQLITE) ====================
window.toggle_task_completion = async function (task_id) {
    sync_current_date();
    const iso = app_state.active_checklist_date;
    const list = [...(app_state.logs_by_date[iso]?.completed_task_ids || [])];
    const idx = list.indexOf(task_id);
    if (idx === -1) list.push(task_id);
    else list.splice(idx, 1);

    app_state.logs_by_date[iso] = { completed_task_ids: list };
    render_all();

    await api_request(`/api/logs/${iso}`, 'POST', { completed_task_ids: list });
};

window.open_task_editor_modal = function (task_id) {
    document.getElementById('edit-task-id').value = task_id || '';
    if (task_id) {
        const task = app_state.tasks.find((t) => t.id === task_id);
        document.getElementById('task-modal-heading').textContent = 'Edit Habit';
        document.getElementById('task-title-input').value = task ? task.title : '';
        document.getElementById('task-points-input').value = task ? task.points : 20;
    } else {
        document.getElementById('task-modal-heading').textContent = 'Add Daily Habit';
        document.getElementById('task-title-input').value = '';
        document.getElementById('task-points-input').value = 20;
    }
    open_modal('task-editor-modal');
};

window.save_task_from_modal = async function () {
    const id_val = document.getElementById('edit-task-id').value;
    const title = document.getElementById('task-title-input').value.trim();
    const points = Number(document.getElementById('task-points-input').value) || 20;
    if (!title) return;

    let updated = [...app_state.tasks];
    if (id_val) {
        updated = updated.map((t) => (t.id === Number(id_val) ? { ...t, title, points } : t));
    } else {
        updated.push({ id: Date.now(), title, points });
    }

    close_modal('task-editor-modal');
    const data = await api_request('/api/tasks', 'PUT', { tasks: updated });
    app_state.tasks = data.tasks;
    render_all();
};

window.delete_task = async function (task_id) {
    const updated = app_state.tasks.filter((t) => t.id !== task_id);
    const data = await api_request('/api/tasks', 'PUT', { tasks: updated });
    app_state.tasks = data.tasks;
    render_all();
};

window.move_task_order = async function (index, direction) {
    const target = index + direction;
    if (target < 0 || target >= app_state.tasks.length) return;
    const updated = [...app_state.tasks];
    const [moved] = updated.splice(index, 1);
    updated.splice(target, 0, moved);

    const data = await api_request('/api/tasks', 'PUT', { tasks: updated });
    app_state.tasks = data.tasks;
    render_all();
};

window.save_challenge_settings = async function () {
    app_state.challenge = {
        ...app_state.challenge,
        title: document.getElementById('input-challenge-title').value.trim() || '30-day discipline challenge',
        start_date: document.getElementById('input-start-date').value || '2026-11-01',
        end_date: document.getElementById('input-end-date').value || '2026-11-30'
    };
    close_modal('challenge-modal');
    render_all();
    await api_request('/api/challenge', 'PUT', { challenge: app_state.challenge });
};

window.change_month = function (delta) {
    const next = app_state.current_month_index + delta;
    if (next >= 0 && next < months_meta.length) {
        app_state.current_month_index = next;
        render_all();
    }
};

window.select_calendar_date = function (iso) {
    app_state.selected_calendar_date = iso;
    render_all();
};

window.open_date_in_checklist = function (iso) {
    app_state.active_checklist_date = iso;
    render_all();
};

window.open_modal = function (id) {
    if (id === 'challenge-modal') {
        document.getElementById('input-challenge-title').value = app_state.challenge.title;
        document.getElementById('input-start-date').value = app_state.challenge.start_date;
        document.getElementById('input-end-date').value = app_state.challenge.end_date;
    }
    document.getElementById(id).classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
};

window.close_modal = function (id) {
    document.getElementById(id).classList.add('hidden');
};

window.hide_toast = function () {
    document.getElementById('notification-toast').classList.add('hidden');
};

function escape_html(str) {
    const div = document.createElement('div');
    div.textContent = String(str ?? '');
    return div.innerHTML;
}