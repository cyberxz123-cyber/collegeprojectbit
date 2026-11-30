// Shared helpers for all pages: API calls, formatting, icons, dialogs, toasts, tickets.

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

const svg = (body, sw = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICONS = {
  mark: svg('<path d="M4 9h16M8 3v4M16 3v4"/><rect x="4" y="5" width="16" height="15" rx="2"/>', 2.4),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/>', 2),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>', 2),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>', 2.2),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2.4),
  warning: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.5"/>', 2),
  calendarAdd: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9h16M8 3v4M16 3v4M12 12v5M9.5 14.5h5"/>'),
  download: svg('<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 2),
};

function seatLevel(e) {
  if (e.seatsLeft === 0) return 'full';
  return e.seatsLeft / e.seats <= 0.2 ? 'low' : '';
}

function seatsText(e) {
  if (e.seatsLeft === 0) return 'Full';
  if (seatLevel(e) === 'low') return `Only ${e.seatsLeft} left`;
  return `${e.seatsLeft} of ${e.seats} seats left`;
}

function seatsBlock(e) {
  const pct = Math.round((e.registered / e.seats) * 100);
  return `<div class="seats ${seatLevel(e)}">${seatsText(e)}<div class="bar" role="img" aria-label="${pct}% of seats taken"><i style="width:${pct}%"></i></div></div>`;
}

function banner(text) {
  return `<div class="banner" role="alert">${ICONS.warning}<span>${escapeHtml(text)}</span></div>`;
}

function emptyState(title, text, action = '') {
  return `<div class="empty fade"><h3>${title}</h3><p>${text}</p>${action}</div>`;
}

// ---------- Dialogs ----------
// openSheet(title, html, {wide}) shows a modal dialog and returns its body element.
function openSheet(title, html, { wide = false } = {}) {
  let dialog = document.getElementById('sheet');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'sheet';
    dialog.className = 'sheet';
    dialog.innerHTML = `<div class="sheet-head"><h2></h2><button class="sheet-close" aria-label="Close">${ICONS.close}</button></div><div class="sheet-body"></div>`;
    document.body.appendChild(dialog);
    dialog.querySelector('.sheet-close').addEventListener('click', closeSheet);
    dialog.addEventListener('click', (ev) => { if (ev.target === dialog) closeSheet(); });
    dialog.addEventListener('cancel', (ev) => { ev.preventDefault(); closeSheet(); });
  }
  dialog.classList.remove('closing');
  dialog.classList.toggle('wide', wide);
  dialog.querySelector('h2').textContent = title;
  const body = dialog.querySelector('.sheet-body');
  body.innerHTML = html;
  body.scrollTop = 0;
  if (!dialog.open) dialog.showModal();
  return body;
}

function closeSheet() {
  const dialog = document.getElementById('sheet');
  if (!dialog || !dialog.open || dialog.classList.contains('closing')) return;
  dialog.classList.add('closing');
  setTimeout(() => {
    dialog.close();
    dialog.classList.remove('closing');
  }, 150);
}

function confirmAlert({ title, message, confirmText = 'OK', destructive = false }) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'alert';
    dialog.innerHTML = `
      <div class="alert-text"><h2>${escapeHtml(title)}</h2><p>${escapeHtml(message)}</p></div>
      <div class="alert-actions">
        <button class="btn" value="cancel">Cancel</button>
        <button class="btn btn-primary" value="ok"${destructive ? ' style="background:var(--danger);border-color:var(--danger);color:#fff"' : ''}>${escapeHtml(confirmText)}</button>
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

function toast(text) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(el.timer);
  el.timer = setTimeout(() => el.classList.remove('show'), 2200);
}

// ---------- Ticket ----------
function ticket(reg) {
  const e = reg.event;
  return `
    <div class="ticket">
      <div class="ticket-top">
        <div class="label">EventSeeker · ${escapeHtml(e.category)}</div>
        <h3>${escapeHtml(e.title)}</h3>
        <div class="ticket-fields">
          <div><small>Date</small><strong>${formatDate(e.date)}</strong></div>
          <div><small>Time</small><strong>${formatTime(e.time)}</strong></div>
          <div><small>Venue</small><strong>${escapeHtml(e.venue)}</strong></div>
        </div>
      </div>
      <div class="ticket-cut"></div>
      <div class="ticket-bottom">
        <div><small>Confirmation code</small><div class="code">${escapeHtml(reg.code)}</div></div>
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
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EventSeeker//EN', 'BEGIN:VEVENT',
    `UID:${e.id}@eventseeker`, `DTSTART:${start}`, `DTEND:${end}`,
    `SUMMARY:${e.title}`, `LOCATION:${e.venue}`, `DESCRIPTION:${(e.description || '').replace(/\n/g, ' ')}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  link.download = `${e.id}.ics`;
  link.click();
}

// ---------- Header ----------
function renderNav(active) {
  const tabs = [
    ['events', '/', 'Events', 'Events'],
    ['my', '/my.html', 'My registrations', 'My events'],
    ['admin', '/admin.html', 'Admin', 'Admin'],
  ];
  document.getElementById('navbar').innerHTML = `
    <div class="navbar-inner">
      <a class="brand" href="/"><span class="brand-mark">${ICONS.mark}</span>EventSeeker</a>
      <nav class="tabs" aria-label="Main">
        ${tabs.map(([key, href, label, short]) => `<a class="tab" href="${href}" ${key === active ? 'aria-current="page"' : ''}><span class="long">${label}</span><span class="short">${short}</span></a>`).join('')}
      </nav>
    </div>`;
}

function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
}
