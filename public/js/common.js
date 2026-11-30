// Shared helpers for all pages: API calls, formatting, icons, sheets, alerts, toasts.

async function api(method, url, body, headers = {}) {
  const res = await fetch(url, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error((data && data.error) || `Request failed (${res.status})`);
  return data;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const toDate = (date) => new Date(date + 'T00:00:00');

function formatDate(date, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return toDate(date).toLocaleDateString('en-IN', opts);
}

function formatTime(time) {
  const [h, m] = time.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

function daysUntil(date) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((toDate(date) - today) / 86400000);
}

function relativeDay(date) {
  const d = daysUntil(date);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d < 0) return 'Ended';
  if (d < 7) return `In ${d} days`;
  if (d < 14) return 'Next week';
  return `In ${Math.round(d / 7)} weeks`;
}

// Line icons in the style of SF Symbols.
const svg = (body, sw = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICONS = {
  calendar: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  pin: svg('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  ticket: svg('<path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4z"/><path d="M14 6v12" stroke-dasharray="2 2.2"/>'),
  person: svg('<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6"/>'),
  people: svg('<circle cx="9" cy="8.5" r="3.3"/><path d="M2.8 19.5c.6-3.2 3.1-5 6.2-5s5.6 1.8 6.2 5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.6c2.5.2 4.3 1.8 4.8 4.4"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5"/>'),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/>', 2),
  chevron: svg('<path d="m9.5 6 6 6-6 6"/>', 2.2),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>', 3),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 3),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 2.2),
  pencil: svg('<path d="M15.5 5.5l3 3L8 19l-4 1 1-4z"/><path d="M13.5 7.5l3 3"/>'),
  trash: svg('<path d="M4.5 7h15M10 7V4.8h4V7M6.5 7l.9 12.2a1.5 1.5 0 0 0 1.5 1.3h6.2a1.5 1.5 0 0 0 1.5-1.3L17.5 7M10 11v6M14 11v6"/>'),
  download: svg('<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>'),
  calendarAdd: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/>'),
  lock: svg('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>', 2),
  warning: svg('<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.3"/>', 2),
  sparkle: svg('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>'),
  logout: svg('<path d="M14 4.5H6.5A1.5 1.5 0 0 0 5 6v12a1.5 1.5 0 0 0 1.5 1.5H14M10 12h10M16.5 8.5 20 12l-3.5 3.5"/>'),
};

const CATEGORY_COLORS = { Hackathon: 'var(--indigo)', Workshop: 'var(--blue)', Symposium: 'var(--teal)', Cultural: 'var(--pink)', Other: 'var(--gray)' };
const catColor = (category) => CATEGORY_COLORS[category] || CATEGORY_COLORS.Other;

function catLabel(category) {
  return `<span class="cat" style="--c:${catColor(category)}">${escapeHtml(category)}</span>`;
}

function dateTile(date, size = '') {
  const d = toDate(date);
  const month = d.toLocaleDateString('en-IN', { month: 'short' });
  return `<div class="date-tile ${size}" aria-hidden="true"><span class="m">${month}</span><span class="d">${d.getDate()}</span></div>`;
}

function seatLevel(e) {
  if (e.seatsLeft === 0) return 'full';
  return e.seatsLeft / e.seats <= 0.2 ? 'low' : '';
}

function seatsCapsule(e) {
  const text = e.seatsLeft === 0 ? 'Full' : e.seatsLeft === 1 ? '1 seat left' : `${e.seatsLeft} seats left`;
  return `<span class="capsule ${seatLevel(e)}">${text}</span>`;
}

function seatsMeter(e) {
  const pct = Math.round((e.registered / e.seats) * 100);
  return `<div class="meter ${seatLevel(e)}" role="img" aria-label="${pct}% of seats taken"><i style="width:${pct}%"></i></div>`;
}

function metaRow(e) {
  return `<div class="meta-row">
    <span>${ICONS.clock}${formatDate(e.date)} · ${formatTime(e.time)}</span>
    <span>${ICONS.pin}${escapeHtml(e.venue)}</span>
  </div>`;
}

function banner(text, kind = '') {
  return `<div class="banner ${kind}" role="alert">${kind === 'ok' ? ICONS.check : ICONS.warning}<span>${escapeHtml(text)}</span></div>`;
}

function emptyState(icon, title, text, action = '') {
  return `<div class="empty"><div class="glyph">${ICONS[icon]}</div><h3>${title}</h3><p>${text}</p>${action}</div>`;
}

// ---------- Sheets ----------
// openSheet(title, html, {wide}) shows a modal sheet and returns its body element.
function openSheet(title, html, { wide = false } = {}) {
  let dialog = document.getElementById('sheet');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'sheet';
    dialog.className = 'sheet';
    dialog.innerHTML = `<div class="sheet-head"><h2></h2><button class="sheet-close" aria-label="Close">${ICONS.close}</button></div><div class="sheet-body"></div>`;
    document.body.appendChild(dialog);
    dialog.querySelector('.sheet-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (ev) => { if (ev.target === dialog) dialog.close(); });
  }
  dialog.classList.toggle('wide', wide);
  dialog.querySelector('h2').textContent = title;
  const body = dialog.querySelector('.sheet-body');
  body.innerHTML = html;
  body.scrollTop = 0;
  if (!dialog.open) dialog.showModal();
  return body;
}

function setSheetTitle(title) {
  document.querySelector('#sheet h2').textContent = title;
}

function closeSheet() {
  const dialog = document.getElementById('sheet');
  if (dialog && dialog.open) dialog.close();
}

// ---------- Alert (confirm) ----------
function confirmAlert({ title, message, confirmText = 'OK', destructive = false }) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'alert';
    dialog.innerHTML = `
      <div class="alert-text"><h2>${escapeHtml(title)}</h2><p>${escapeHtml(message)}</p></div>
      <div class="alert-actions">
        <button value="cancel">Cancel</button>
        <button value="ok" class="${destructive ? 'destructive' : ''}" style="${destructive ? '' : 'font-weight:600'}">${escapeHtml(confirmText)}</button>
      </div>`;
    document.body.appendChild(dialog);
    dialog.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button');
      if (btn) dialog.close(btn.value);
    });
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'ok');
      dialog.remove();
    });
    dialog.showModal();
  });
}

// ---------- Toast ----------
function toast(text) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.innerHTML = `${ICONS.check}<span>${escapeHtml(text)}</span>`;
  el.classList.add('show');
  clearTimeout(el.timer);
  el.timer = setTimeout(() => el.classList.remove('show'), 2400);
}

// ---------- Ticket (Wallet-style pass) ----------
function ticket(reg) {
  const e = reg.event;
  return `
    <div class="pass" style="--c:${catColor(e.category)}">
      <div class="pass-top">
        <div class="kicker">${escapeHtml(e.category)} · CampusEvents</div>
        <h3>${escapeHtml(e.title)}</h3>
        <div class="pass-fields">
          <div><small>Date</small><strong>${formatDate(e.date)}</strong></div>
          <div><small>Time</small><strong>${formatTime(e.time)}</strong></div>
          <div><small>Venue</small><strong>${escapeHtml(e.venue)}</strong></div>
        </div>
      </div>
      <div class="pass-perf"></div>
      <div class="pass-bottom">
        <div><small>Confirmation</small><div class="code">${escapeHtml(reg.code)}</div></div>
        <div class="who">${escapeHtml(reg.name)}<span>${escapeHtml(reg.rollNo)}</span></div>
      </div>
    </div>`;
}

// Downloads an .ics file so the event can be added to any calendar app.
function addToCalendar(e) {
  const start = `${e.date.replace(/-/g, '')}T${e.time.replace(':', '')}00`;
  const endDate = new Date(`${e.date}T${e.time}:00`);
  endDate.setHours(endDate.getHours() + 2);
  const pad = (n) => String(n).padStart(2, '0');
  const end = `${endDate.getFullYear()}${pad(endDate.getMonth() + 1)}${pad(endDate.getDate())}T${pad(endDate.getHours())}${pad(endDate.getMinutes())}00`;
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CampusEvents//EN', 'BEGIN:VEVENT',
    `UID:${e.id}@campusevents`, `DTSTART:${start}`, `DTEND:${end}`,
    `SUMMARY:${e.title}`, `LOCATION:${e.venue}`, `DESCRIPTION:${(e.description || '').replace(/\n/g, ' ')}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  link.download = `${e.id}.ics`;
  link.click();
}

// ---------- Navigation bar ----------
function renderNav(active) {
  const tabs = [
    ['events', '/', 'Events', ICONS.calendar],
    ['my', '/my.html', 'My Registrations', ICONS.ticket],
    ['admin', '/admin.html', 'Admin', ICONS.gear],
  ];
  document.getElementById('navbar').innerHTML = `
    <div class="navbar-inner">
      <a class="brand" href="/"><span class="brand-mark">${ICONS.calendar}</span>CampusEvents</a>
      <nav class="tabs" aria-label="Main">
        ${tabs.map(([key, href, label, icon]) => `<a class="tab" href="${href}" ${key === active ? 'aria-current="page"' : ''}>${icon}<span>${label}</span></a>`).join('')}
      </nav>
    </div>`;
}

function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
}
