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
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>', 2.2),
  // Category glyphs
  code: svg('<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>'),
  laptop: svg('<rect x="4.5" y="5" width="15" height="10.5" rx="1.8"/><path d="M2.5 19h19M10 8.5 8 10.3l2 1.7M14 8.5l2 1.8-2 1.7"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>'),
  music: svg('<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  star: svg('<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>'),
};

const CATEGORY_COLORS = { Hackathon: 'var(--indigo)', Workshop: 'var(--blue)', Symposium: 'var(--teal)', Cultural: 'var(--pink)', Other: 'var(--gray)' };
const catColor = (category) => CATEGORY_COLORS[category] || CATEGORY_COLORS.Other;
const AVATAR_COLORS = ['var(--blue)', 'var(--indigo)', 'var(--pink)', 'var(--teal)', 'var(--orange)'];

// Colour palettes for generated cover art: [base, a, b, c]
const COVER_PALETTES = {
  Hackathon: ['#2b1d8f', '#6d5dfc', '#2f80ff', '#c03cff'],
  Workshop: ['#063b8c', '#1e90ff', '#00c2d1', '#3a5bff'],
  Symposium: ['#044d52', '#10b3a3', '#3ad29f', '#1a7fd4'],
  Cultural: ['#8a0f3d', '#ff375f', '#ff8a3d', '#c026d3'],
  Other: ['#2c2c34', '#636370', '#8e8e9e', '#3a3a52'],
};
const CATEGORY_GLYPHS = { Hackathon: 'code', Workshop: 'laptop', Symposium: 'mic', Cultural: 'music', Other: 'star' };

function hashString(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

// Inline style for an event's cover: same event always gets the same artwork.
function coverStyle(e) {
  const [base, a, b, c] = COVER_PALETTES[e.category] || COVER_PALETTES.Other;
  const h = hashString(e.id || e.title);
  const pos = (shift, min, range) => `${min + ((h >>> shift) % range)}%`;
  return `--base:${base};--a:${a};--b:${b};--c:${c};` +
    `--x1:${pos(0, 0, 40)};--y1:${pos(3, 0, 50)};--x2:${pos(7, 55, 45)};--y2:${pos(11, 10, 50)};--x3:${pos(15, 20, 60)};--y3:${pos(19, 60, 40)}`;
}

function coverGlyph(category) {
  return `<div class="cover-glyph">${ICONS[CATEGORY_GLYPHS[category] || 'star']}</div>`;
}

function glassDate(date) {
  const d = toDate(date);
  return `<div class="glass-date" aria-hidden="true"><small>${d.toLocaleDateString('en-IN', { month: 'short' })}</small><b>${d.getDate()}</b></div>`;
}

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

function setSheetTitle(title) {
  document.querySelector('#sheet h2').textContent = title;
}

// Plays the closing animation, then closes.
function closeSheet() {
  const dialog = document.getElementById('sheet');
  if (!dialog || !dialog.open || dialog.classList.contains('closing')) return;
  dialog.classList.add('closing');
  setTimeout(() => {
    dialog.close();
    dialog.classList.remove('closing');
  }, 260);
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
  el.innerHTML = `<span class="t-icon">${ICONS.check}</span><span>${escapeHtml(text)}</span>`;
  el.classList.add('show');
  clearTimeout(el.timer);
  el.timer = setTimeout(() => el.classList.remove('show'), 2400);
}

// ---------- Ticket (Wallet-style pass) ----------
function ticket(reg) {
  const e = reg.event;
  return `
    <div class="pass">
      <div class="pass-top cover" style="${coverStyle(e)}">
        ${coverGlyph(e.category)}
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

// ---------- Segmented control with a sliding indicator ----------
function updateSegmented(container) {
  let indicator = container.querySelector('.seg-indicator');
  if (!indicator) {
    indicator = document.createElement('span');
    indicator.className = 'seg-indicator';
    container.prepend(indicator);
  }
  const active = container.querySelector('[aria-pressed="true"]');
  if (!active) return;
  indicator.style.width = `${active.offsetWidth}px`;
  indicator.style.transform = `translateX(${active.offsetLeft}px)`;
}

// ---------- Count-up numbers ----------
function countUp(el, to, suffix = '') {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || to === 0) {
    el.textContent = to + suffix;
    return;
  }
  const start = performance.now();
  const duration = 900;
  const step = (now) => {
    const t = Math.min((now - start) / duration, 1);
    el.textContent = Math.round(to * (1 - Math.pow(1 - t, 3))) + suffix;
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Small coloured dots that burst out behind the success tick.
function burst() {
  const colors = ['var(--blue)', 'var(--pink)', 'var(--orange)', 'var(--green)', 'var(--indigo)', 'var(--teal)'];
  return Array.from({ length: 14 }, (_, i) => {
    const angle = (i / 14) * Math.PI * 2;
    const dist = 70 + (i % 3) * 18;
    return `<i style="background:${colors[i % colors.length]};--dx:${Math.round(Math.cos(angle) * dist)}px;--dy:${Math.round(Math.sin(angle) * dist)}px"></i>`;
  }).join('');
}

function initials(name) {
  return String(name).trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

// ---------- Navigation bar ----------
function renderNav(active) {
  const tabs = [
    ['events', '/', 'Events', ICONS.calendar, 'Events'],
    ['my', '/my.html', 'My Registrations', ICONS.ticket, 'Tickets'],
    ['admin', '/admin.html', 'Admin', ICONS.gear, 'Admin'],
  ];
  document.getElementById('navbar').innerHTML = `
    <div class="navbar-inner">
      <a class="brand" href="/"><span class="brand-mark">${ICONS.calendar}</span>CampusEvents</a>
      <nav class="tabs" aria-label="Main">
        ${tabs.map(([key, href, label, icon, short]) => `<a class="tab" href="${href}" aria-label="${label}" ${key === active ? 'aria-current="page"' : ''}>${icon}<span class="long">${label}</span><span class="short">${short}</span></a>`).join('')}
      </nav>
    </div>`;
}

function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
}
