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
  share: svg('<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>', 2),
  ticketIcon: svg('<path d="M4 8a2 2 0 0 0 2-2h12a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H6a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M10 6v12" stroke-dasharray="2 2"/>', 1.8),
  calendarEmpty: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9h16M8 3v4M16 3v4M10 14h4"/>', 1.8),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>', 2),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>', 2.2),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2.4),
  warning: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.5"/>', 2),
  calendarAdd: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9h16M8 3v4M16 3v4M12 12v5M9.5 14.5h5"/>'),
  download: svg('<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 2),
  chevron: svg('<path d="M9 5.5l6.5 6.5L9 18.5"/>', 2.4),
  clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  pin: svg('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  sparkles: svg('<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z"/>', 1.8),
  users: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>'),
  calendar: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9h16M8 3v4M16 3v4"/>'),
  chart: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  image: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m20.5 16-5-5-9 8.5"/>'),
  link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5h6V7"/>'),
};

// Each category has one flat colour (defined in styles.css) and its own icon.
const CATEGORY_VARS = { Hackathon: '--c-hackathon', Workshop: '--c-workshop', Symposium: '--c-symposium', Cultural: '--c-cultural' };
const catVar = (category) => `--cat: var(${CATEGORY_VARS[category] || '--c-other'})`;

const CATEGORY_ICONS = {
  Hackathon: svg('<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5.5l-3 13"/>', 2.2),
  Workshop: svg('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>', 2),
  Symposium: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>', 2),
  Cultural: svg('<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>', 2),
  Other: svg('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>', 2),
  All: svg('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>', 2),
};
const catIcon = (category) => CATEGORY_ICONS[category] || CATEGORY_ICONS.Other;

function dateParts(date) {
  const d = toDate(date);
  return {
    m: d.toLocaleDateString('en-IN', { month: 'short' }),
    d: d.getDate(),
    w: d.toLocaleDateString('en-IN', { weekday: 'short' }),
  };
}

// Event cover: the uploaded/linked photo if there is one, otherwise art in the category colour.
// If the photo fails to load it removes itself and the art underneath shows.
function coverArt(e, extraClass = '', inner = '') {
  const img = e.image ? `<img src="${escapeHtml(e.image)}" alt="" loading="lazy" onerror="this.remove()">` : '';
  return `<div class="cover ${extraClass}" style="${catVar(e.category)}"><span class="cover-art" aria-hidden="true">${catIcon(e.category)}</span>${img}${inner}</div>`;
}

// Cover with date badge, category pill and venue chip, used on cards and in the event dialog
function eventCover(e, extraClass = '') {
  const p = dateParts(e.date);
  const pill = e.seatsLeft === 0
    ? '<span class="cat-pill sold">Sold out</span>'
    : `<span class="cat-pill">${catIcon(e.category)}${escapeHtml(e.category)}</span>`;
  return coverArt(e, extraClass, `
    <div class="cover-top"><span class="date-badge"><b>${p.d}</b><small>${p.m}</small></span>${pill}</div>
    <span class="venue-chip">${ICONS.pin}<span>${escapeHtml(e.venue)}</span></span>`);
}

function seatLevel(e) {
  if (e.seatsLeft === 0) return 'full';
  return e.seatsLeft / e.seats <= 0.2 ? 'low' : '';
}

function seatsText(e) {
  if (e.seatsLeft === 0) return 'Sold out';
  if (seatLevel(e) === 'low') return `Only ${e.seatsLeft} left`;
  return `${e.seatsLeft} seats left`;
}

// label: left-hand text (defaults to "N of M taken"), right: coloured seats-left text
function seatsBlock(e, label = `${e.registered} of ${e.seats} taken`, right = seatsText(e)) {
  const pct = Math.round((e.registered / e.seats) * 100);
  return `<div class="seats ${seatLevel(e)}"><div class="seats-line"><span>${label}</span><b>${right}</b></div><div class="bar" role="img" aria-label="${pct}% of seats taken"><i style="width:${pct}%"></i></div></div>`;
}

function banner(text) {
  return `<div class="banner" role="alert">${ICONS.warning}<span>${escapeHtml(text)}</span></div>`;
}

function emptyState(title, text, action = '', icon = ICONS.calendarEmpty) {
  return `<div class="empty fade"><span class="empty-icon">${icon}</span><h3>${title}</h3><p>${text}</p>${action}</div>`;
}

// "Today", "Tomorrow", "In 3 days" for events in the coming week, otherwise nothing
function soonLabel(date) {
  const days = daysUntil(date);
  if (days < 0 || days > 7) return '';
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
}

// Share an event link: phone share sheet if available, otherwise copy to clipboard
async function shareEvent(e) {
  const url = `${location.origin}/?event=${encodeURIComponent(e.id)}`;
  if (navigator.share) {
    try { await navigator.share({ title: e.title, text: `${e.title}: register on EventSeeker`, url }); } catch { /* closed */ }
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copied');
  } catch {
    prompt('Copy this link', url);
  }
}

// Shows a spinner in a button while work is happening
function setBusy(button, busy, text) {
  button.disabled = busy;
  button.innerHTML = busy ? `<span class="spinner" aria-hidden="true"></span>${text}` : text;
}

// ---------- Dialogs ----------
// openSheet(title, html, {wide, foot}) shows a modal dialog and returns its body element.
// foot is optional HTML pinned under the scrolling body (used for the main action).
function openSheet(title, html, { wide = false, foot = '' } = {}) {
  let dialog = document.getElementById('sheet');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'sheet';
    dialog.className = 'sheet';
    dialog.innerHTML = `<div class="sheet-head"><h2></h2><button class="sheet-close" aria-label="Close">${ICONS.close}</button></div><div class="sheet-body"></div><div class="sheet-foot"></div>`;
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
  const footer = dialog.querySelector('.sheet-foot');
  footer.innerHTML = foot;
  footer.classList.toggle('hidden', !foot);
  if (!dialog.open) dialog.showModal();
  // Focus the content, not the close button, so no focus ring flashes on open
  body.tabIndex = -1;
  body.focus({ preventScroll: true });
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

// With input: {label, type}, resolves with the typed value (or null if cancelled).
function confirmAlert({ title, message, confirmText = 'OK', destructive = false, cancelText = 'Cancel', extraHtml = '', input = null }) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'alert';
    dialog.innerHTML = `
      <div class="alert-text"><h2>${escapeHtml(title)}</h2><p>${escapeHtml(message)}</p>${extraHtml}${input ? `<label class="field alert-field">${escapeHtml(input.label)}<input type="${input.type || 'text'}" autocomplete="off"></label>` : ''}</div>
      <div class="alert-actions">
        ${cancelText ? `<button class="btn" value="cancel">${escapeHtml(cancelText)}</button>` : ''}
        <button class="btn btn-primary" value="ok"${destructive ? ' style="background:var(--danger);border-color:var(--danger);color:#fff"' : ''}>${escapeHtml(confirmText)}</button>
      </div>`;
    document.body.appendChild(dialog);
    dialog.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button');
      if (btn) dialog.close(btn.value);
    });
    const field = dialog.querySelector('input');
    if (field) field.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') dialog.close('ok'); });
    dialog.addEventListener('close', () => {
      const ok = dialog.returnValue === 'ok';
      resolve(field ? (ok ? field.value : null) : ok);
      dialog.remove();
    });
    dialog.showModal();
    if (field) field.focus();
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
  const p = dateParts(e.date);
  // Paper ticket: event details on top, tear-off stub with the confirmation code
  return `
    <div class="ticket" style="${catVar(e.category)}">
      <div class="t-main">
        <div class="t-top">
          <span class="t-kind"><span class="ic" aria-hidden="true">${catIcon(e.category)}</span>${escapeHtml(e.category)}</span>
          <span class="t-brand">EventSeeker</span>
        </div>
        <h3>${escapeHtml(e.title)}</h3>
        <dl class="t-fields">
          <div><dt>Date</dt><dd>${p.w}, ${p.d} ${p.m}</dd></div>
          <div><dt>Time</dt><dd>${formatTime(e.time)}</dd></div>
          <div class="venue"><dt>Venue</dt><dd>${escapeHtml(e.venue)}</dd></div>
          <div class="wide"><dt>Attendee</dt><dd>${escapeHtml(reg.name)} · ${escapeHtml(reg.rollNo)}</dd></div>
        </dl>
      </div>
      <div class="t-stub">
        <span class="t-notch l" aria-hidden="true"></span><span class="t-notch r" aria-hidden="true"></span>
        <small>Confirmation code</small><span class="code">${escapeHtml(reg.code)}</span>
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
// Students only see Events and My registrations; organisers sign in from the footer link.
function renderNav(active) {
  const tabs = [
    ['events', '/', 'Events', 'Events'],
    ['my', '/my.html', 'My registrations', 'My events'],
  ];
  if (active === 'admin') tabs.push(['admin', '/admin.html', 'Admin', 'Admin']);
  document.getElementById('navbar').innerHTML = `
    <div class="navbar-inner">
      <a class="brand" href="/"><span class="brand-mark">${ICONS.sparkles}</span>EventSeeker</a>
      <nav class="tabs" aria-label="Main">
        ${tabs.map(([key, href, label, short]) => `<a class="tab" href="${href}" ${key === active ? 'aria-current="page"' : ''}><span class="long">${label}</span><span class="short">${short}</span></a>`).join('')}
      </nav>
    </div>`;
  if (!document.querySelector('.site-footer')) {
    const footer = document.createElement('footer');
    footer.className = 'site-footer';
    footer.innerHTML = `<div class="inner">
      <a class="brand" href="/"><span class="brand-mark">${ICONS.sparkles}</span>EventSeeker</a>
      <span>College events, one tap to register.</span>
      ${active === 'admin' ? '<a href="/">Back to events</a>' : '<a href="/admin.html">Organiser login</a>'}
    </div>`;
    document.body.appendChild(footer);
  }
}

function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
}
