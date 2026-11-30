// Events page: hero with search + category chips, "Next up" spotlight, card grid, event dialog with registration.
renderNav('events');

let events = [];
let filter = 'All';
let query = '';

const list = document.getElementById('events');
const featured = document.getElementById('featured');
const filters = document.getElementById('filters');
document.getElementById('search-icon').outerHTML = ICONS.search;
document.getElementById('eyebrow').insertAdjacentHTML('afterbegin', ICONS.sparkles);

async function loadEvents() {
  try {
    events = await api('GET', '/api/events');
  } catch (err) {
    list.innerHTML = `<div style="grid-column:1/-1">${banner(`Could not load events: ${err.message}`)}</div>`;
    return;
  }
  const open = events.filter((e) => e.seatsLeft > 0).length;
  document.getElementById('hero-count').textContent = `${events.length} upcoming ${events.length === 1 ? 'event' : 'events'}${open < events.length ? `, ${open} open` : ''}`;
  renderFeatured();
  renderFilters();
  renderEvents();
}

// Days / hours / minutes until the event starts
function countdown(e) {
  const ms = Math.max(new Date(`${e.date}T${e.time}:00`) - Date.now(), 0);
  const parts = [[Math.floor(ms / 86400000), 'days'], [Math.floor(ms / 3600000) % 24, 'hrs'], [Math.floor(ms / 60000) % 60, 'min']];
  return `<div class="countdown" aria-label="Starts in ${parts[0][0]} days">${parts.map(([n, label]) => `<span><b>${n}</b><small>${label}</small></span>`).join('')}</div>`;
}

function renderFeatured() {
  const next = events.find((e) => e.seatsLeft > 0);
  if (!next) {
    featured.innerHTML = '';
    return;
  }
  featured.innerHTML = `
    <article class="spotlight" style="${catVar(next.category)}">
      ${eventCover(next)}
      <div class="spot-body">
        <p class="spot-kicker">${ICONS.sparkles}Next up${soonLabel(next.date) ? ` · ${soonLabel(next.date)}` : ''}</p>
        <h2>${escapeHtml(next.title)}</h2>
        <p class="spot-sub">${formatDate(next.date)}, ${formatTime(next.time)} · ${seatsText(next)}</p>
        <div class="spot-foot">
          ${countdown(next)}
          <button class="btn btn-primary" data-id="${next.id}">Register${ICONS.arrow}</button>
        </div>
      </div>
    </article>`;
}

function renderFilters() {
  const categories = ['All', ...new Set(events.map((e) => e.category))];
  filters.innerHTML = categories.map((c) => {
    const count = c === 'All' ? events.length : events.filter((e) => e.category === c).length;
    const style = c === 'All' ? '' : ` style="${catVar(c)}"`;
    return `<button type="button" data-cat="${escapeHtml(c)}" aria-pressed="${c === filter}"${style}>${c === 'All' ? '' : '<span class="dot"></span>'}${escapeHtml(c)}<span class="n">${count}</span></button>`;
  }).join('');
}

function card(e, i) {
  const soon = soonLabel(e.date);
  return `
    <article class="card" data-id="${e.id}" style="${catVar(e.category)};animation-delay:${Math.min(i, 8) * 50}ms">
      ${eventCover(e)}
      <div class="card-body">
        <h3>${escapeHtml(e.title)}</h3>
        <p class="card-meta">
          <span>${ICONS.clock}${formatTime(e.time)} · ${formatDate(e.date)}</span>
          ${soon ? `<span class="soon">${soon}</span>` : ''}
        </p>
        ${e.description ? `<p class="card-desc">${escapeHtml(e.description)}</p>` : ''}
        <div class="card-foot">
          ${seatsBlock(e)}
          ${e.seatsLeft
            ? `<button class="btn btn-primary btn-block" data-id="${e.id}">Register now</button>`
            : `<button class="btn btn-block" data-id="${e.id}">View details</button>`}
        </div>
      </div>
    </article>`;
}

function renderEvents() {
  const q = query.toLowerCase();
  const shown = events.filter((e) =>
    (filter === 'All' || e.category === filter) &&
    (!q || `${e.title} ${e.venue} ${e.category} ${e.description}`.toLowerCase().includes(q)));

  document.getElementById('count').textContent = `Showing ${shown.length} ${shown.length === 1 ? 'event' : 'events'}`;

  if (!events.length) {
    list.innerHTML = emptyState('No upcoming events', 'New events will appear here as soon as they are announced.');
    return;
  }
  if (!shown.length) {
    list.innerHTML = emptyState('No matching events', 'Try a different search or category.', '<button class="btn" id="clear-filters">Clear search and filters</button>', ICONS.search);
    return;
  }
  list.innerHTML = shown.map(card).join('');
}

function openEvent(id) {
  const e = events.find((x) => x.id === id);
  const saved = JSON.parse(storageGet('student') || '{}');
  const fact = (icon, label, value, cls = '') => `<div class="${cls}"><span class="ic">${icon}</span><div style="min-width:0;flex:1"><dt>${label}</dt><dd>${value}</dd></div></div>`;
  const body = openSheet('Event details', `
    ${eventCover(e, 'sheet-cover')}
    <div>
      <span class="chip" style="${catVar(e.category)}"><span class="chip-icon" aria-hidden="true">${catIcon(e.category)}</span>${escapeHtml(e.category)}</span>
      <h3 class="title" style="margin-top:10px">${escapeHtml(e.title)}</h3>
    </div>
    ${e.description ? `<p class="desc">${escapeHtml(e.description)}</p>` : ''}
    <dl class="facts">
      ${fact(ICONS.calendar, 'Date', formatDate(e.date, { weekday: 'long', day: 'numeric', month: 'long' }))}
      ${fact(ICONS.clock, 'Time', formatTime(e.time))}
      ${fact(ICONS.pin, 'Venue', escapeHtml(e.venue), 'wide')}
      ${fact(ICONS.users, 'Seats', seatsBlock(e), 'wide')}
    </dl>
    <div class="sheet-tools">
      <button type="button" class="btn btn-sm" id="share">${ICONS.share}Share event</button>
      <button type="button" class="btn btn-sm" id="cal">${ICONS.calendarAdd}Add to calendar</button>
    </div>
    ${e.seatsLeft === 0 ? banner('This event is sold out. Check back later in case someone cancels.') : `
    <h4 class="form-title">Register</h4>
    <form id="register-form" class="form" novalidate>
      <label class="field">Full name<input name="name" required autocomplete="name" value="${escapeHtml(saved.name)}"></label>
      <div class="form-row">
        <label class="field">College email<input name="email" type="email" required autocomplete="email" placeholder="you@college.edu" value="${escapeHtml(saved.email)}"></label>
        <label class="field">Roll number<input name="rollNo" required placeholder="21CS042" value="${escapeHtml(saved.rollNo)}"></label>
      </div>
      <label class="field">Password <span class="hint">First time? Create one (6+ characters). Registered before? Use the same one.</span>
        <input name="password" type="password" required minlength="6" autocomplete="current-password">
      </label>
      <div id="form-msg"></div>
    </form>`}`, {
    foot: e.seatsLeft === 0 ? '' : '<button type="submit" form="register-form" id="register-btn" class="btn btn-primary btn-block">Register for this event</button>',
  });

  const form = body.querySelector('#register-form');
  if (form) form.addEventListener('submit', (ev) => submitRegistration(ev, e));
  body.querySelector('#share').addEventListener('click', () => shareEvent(e));
  body.querySelector('#cal').addEventListener('click', () => addToCalendar(e));
}

async function submitRegistration(ev, e) {
  ev.preventDefault();
  const form = ev.target;
  const msg = form.querySelector('#form-msg');
  const button = document.getElementById('register-btn');
  const student = Object.fromEntries(new FormData(form));
  if (!student.name.trim() || !student.email.trim() || !student.rollNo.trim() || !student.password) {
    msg.innerHTML = banner('Please fill in your name, email, roll number and password.');
    return;
  }
  setBusy(button, true, 'Registering…');
  try {
    const reg = await api('POST', `/api/events/${e.id}/register`, student);
    const { password, ...remember } = student; // never store the password in the browser
    storageSet('student', JSON.stringify(remember));
    storageSet('email', reg.email);
    const keyNote = `<p class="key-hint">${reg.newAccount
      ? 'Your password is set. Use your email and this password to view or cancel registrations, and for future registrations.'
      : 'Saved to your registrations. Sign in with your email and password under My registrations.'}</p>`;
    const body = openSheet('Registration confirmed', `
      <div class="confirm-head">
        <div class="check">${ICONS.check}</div>
        <div><h3>You're registered</h3><p>Show this ticket at the venue.</p></div>
      </div>
      ${ticket(reg)}
      ${keyNote}
      <div class="ticket-actions">
        <button class="btn" id="add-cal">${ICONS.calendarAdd}Add to calendar</button>
        <a class="btn" href="/my.html">View my registrations</a>
      </div>`);
    body.querySelector('#add-cal').addEventListener('click', () => addToCalendar(reg.event));
    loadEvents(); // refresh seat counts behind the dialog
  } catch (err) {
    msg.innerHTML = banner(err.message);
    setBusy(button, false, 'Register for this event');
  }
}

// Clear search + category from the "no matching events" message
list.addEventListener('click', (ev) => {
  if (!ev.target.closest('#clear-filters')) return;
  filter = 'All';
  query = '';
  document.getElementById('search').value = '';
  renderFilters();
  renderEvents();
});

// Press "/" anywhere to jump to search
document.addEventListener('keydown', (ev) => {
  if (ev.key !== '/' || ev.target.closest('input, textarea, select, dialog')) return;
  ev.preventDefault();
  document.getElementById('search').focus();
});

filters.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-cat]');
  if (!btn) return;
  filter = btn.dataset.cat;
  renderFilters();
  renderEvents();
});
document.getElementById('search').addEventListener('input', (ev) => {
  query = ev.target.value.trim();
  renderEvents();
});
// The whole card (and the spotlight's button) opens the event
document.body.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-id]');
  if (el && !el.closest('dialog')) openEvent(el.dataset.id);
});

// Shared links like /?event=codestorm-hackathon open that event straight away
loadEvents().then(() => {
  const id = new URLSearchParams(location.search).get('event');
  if (!id) return;
  history.replaceState(null, '', '/');
  if (events.some((e) => e.id === id)) openEvent(id);
  else toast('That event is no longer open for registration');
});
