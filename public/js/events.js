// Events page: next-up poster, agenda grouped by month, category filter, search, event dialog with registration.
renderNav('events');

let events = [];
let filter = 'All';
let query = '';

const list = document.getElementById('events');
const featured = document.getElementById('featured');
const filters = document.getElementById('filters');
document.getElementById('search-icon').outerHTML = ICONS.search;

async function loadEvents() {
  try {
    events = await api('GET', '/api/events');
  } catch (err) {
    list.innerHTML = `<div style="margin-top:24px">${banner(`Could not load events: ${err.message}`)}</div>`;
    return;
  }
  renderFeatured();
  renderFilters();
  renderEvents();
}

function renderFeatured() {
  const next = events.find((e) => e.seatsLeft > 0);
  if (!next) {
    featured.innerHTML = '';
    return;
  }
  const p = dateParts(next.date);
  const days = daysUntil(next.date);
  const when = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
  const weekday = toDate(next.date).toLocaleDateString('en-IN', { weekday: 'long' });
  // Apple-style product tile; the big Calendar icon is the "product shot"
  featured.innerHTML = `
    <article class="featured" style="${catVar(next.category)}">
      <span class="tile-icon" aria-hidden="true">${catIcon(next.category)}</span>
      <p class="eyebrow-light">Next up · ${when}</p>
      <h2>${escapeHtml(next.title)}</h2>
      <p class="sub">${formatDate(next.date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${formatTime(next.time)} · ${escapeHtml(next.venue)}</p>
      <div class="featured-actions">
        <button class="btn btn-light" data-id="${next.id}">Register</button>
        <button class="more-light" data-id="${next.id}">Details${ICONS.chevron}</button>
      </div>
      <p class="note">${seatsText(next)} · ${escapeHtml(next.category)}</p>
      <div class="big-cal" aria-hidden="true"><span class="w">${weekday}</span><span class="d">${p.d}</span></div>
    </article>`;
}

function renderFilters() {
  const categories = ['All', ...new Set(events.map((e) => e.category))];
  filters.innerHTML = categories.map((c) => {
    const style = c === 'All' ? '' : ` style="${catVar(c)}"`;
    return `<button type="button" data-cat="${escapeHtml(c)}" aria-pressed="${c === filter}"${style}><span class="sw">${catIcon(c === 'All' ? 'All' : c)}</span>${escapeHtml(c)}</button>`;
  }).join('');
}

function renderEvents() {
  const q = query.toLowerCase();
  const shown = events.filter((e) =>
    (filter === 'All' || e.category === filter) &&
    (!q || `${e.title} ${e.venue} ${e.category}`.toLowerCase().includes(q)));

  document.getElementById('count').textContent = `${shown.length} ${shown.length === 1 ? 'event' : 'events'}`;

  if (!events.length) {
    list.innerHTML = emptyState('No upcoming events', 'New events will appear here as soon as they are announced.');
    return;
  }
  if (!shown.length) {
    list.innerHTML = emptyState('No matching events', 'Try a different search or category.');
    return;
  }

  // Group by month, e.g. "January 2027"
  const months = new Map();
  for (const e of shown) {
    const key = toDate(e.date).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(e);
  }

  list.innerHTML = [...months].map(([month, items]) => `
    <section class="month">
      <h2>${month}</h2>
      <ol class="agenda">
        ${items.map((e) => `
          <li>
            <button class="row" data-id="${e.id}" style="${catVar(e.category)}">
              ${dateBlock(e)}
              <div>
                <p class="kind-line">${kindLabel(e.category)}</p>
                <h3>${escapeHtml(e.title)}</h3>
                <p class="meta">${formatTime(e.time)} · ${escapeHtml(e.venue)}</p>
              </div>
              ${seatsBlock(e)}
              <span class="row-cta">${ICONS.chevron}</span>
            </button>
          </li>`).join('')}
      </ol>
    </section>`).join('');
}

function openEvent(id) {
  const e = events.find((x) => x.id === id);
  const p = dateParts(e.date);
  const saved = JSON.parse(storageGet('student') || '{}');
  const body = openSheet('Event details', `
    <div class="sheet-poster" style="${catVar(e.category)}">
      <div class="pdate"><span class="m">${p.m}</span><span class="d">${p.d}</span></div>
      <div><p class="label"><span class="label-icon" aria-hidden="true">${catIcon(e.category)}</span>${escapeHtml(e.category)} · ${p.w}, ${formatTime(e.time)}</p><h3>${escapeHtml(e.title)}</h3></div>
    </div>
    ${e.description ? `<p class="desc" style="margin:0">${escapeHtml(e.description)}</p>` : ''}
    <dl class="details">
      <dt>Date</dt><dd>${formatDate(e.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</dd>
      <dt>Time</dt><dd>${formatTime(e.time)}</dd>
      <dt>Venue</dt><dd>${escapeHtml(e.venue)}</dd>
      <dt>Seats</dt><dd>${seatsBlock(e)}</dd>
    </dl>
    ${e.seatsLeft === 0 ? banner('This event is full. Check back later in case someone cancels.') : `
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
      <button type="submit" class="btn btn-primary btn-block">Register for this event</button>
    </form>`}`);

  const form = body.querySelector('#register-form');
  if (form) form.addEventListener('submit', (ev) => submitRegistration(ev, e));
}

async function submitRegistration(ev, e) {
  ev.preventDefault();
  const form = ev.target;
  const msg = form.querySelector('#form-msg');
  const button = form.querySelector('button[type=submit]');
  const student = Object.fromEntries(new FormData(form));
  if (!student.name.trim() || !student.email.trim() || !student.rollNo.trim() || !student.password) {
    msg.innerHTML = banner('Please fill in your name, email, roll number and password.');
    return;
  }
  button.disabled = true;
  button.textContent = 'Registering…';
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
    loadEvents();
  } catch (err) {
    msg.innerHTML = banner(err.message);
    button.disabled = false;
    button.textContent = 'Register for this event';
  }
}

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
document.querySelector('main').addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-id]');
  if (btn) openEvent(btn.dataset.id);
});

loadEvents();
