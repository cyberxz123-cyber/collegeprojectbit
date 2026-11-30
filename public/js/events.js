// Events page: agenda grouped by month, category filter, search, event dialog with registration.
renderNav('events');

let events = [];
let filter = 'All';
let query = '';

const list = document.getElementById('events');
const filters = document.getElementById('filters');
document.getElementById('search-icon').outerHTML = ICONS.search;

async function loadEvents() {
  try {
    events = await api('GET', '/api/events');
  } catch (err) {
    list.innerHTML = `<div style="margin-top:24px">${banner(`Could not load events: ${err.message}`)}</div>`;
    return;
  }
  renderFilters();
  renderEvents();
}

function renderFilters() {
  const categories = ['All', ...new Set(events.map((e) => e.category))];
  filters.innerHTML = categories
    .map((c) => `<button type="button" data-cat="${escapeHtml(c)}" aria-pressed="${c === filter}">${escapeHtml(c)}</button>`)
    .join('');
}

function renderEvents() {
  const q = query.toLowerCase();
  const shown = events.filter((e) =>
    (filter === 'All' || e.category === filter) &&
    (!q || `${e.title} ${e.venue} ${e.category}`.toLowerCase().includes(q)));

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
    <section class="month fade">
      <h2>${month}</h2>
      <ol class="agenda">
        ${items.map((e) => `
          <li>
            <button class="row" data-id="${e.id}">
              <div class="when"><span class="day">${toDate(e.date).getDate()}</span><span class="dow">${formatDate(e.date, { weekday: 'short' })}</span></div>
              <div>
                <p class="kind">${escapeHtml(e.category)}</p>
                <h3>${escapeHtml(e.title)}</h3>
                <p class="meta">${formatTime(e.time)} · ${escapeHtml(e.venue)}</p>
              </div>
              ${seatsBlock(e)}
              <span class="row-cta">${e.seatsLeft ? 'Register' : 'Details'}${ICONS.arrow}</span>
            </button>
          </li>`).join('')}
      </ol>
    </section>`).join('');
}

function openEvent(id) {
  const e = events.find((x) => x.id === id);
  const saved = JSON.parse(storageGet('student') || '{}');
  const body = openSheet(e.category, `
    <div>
      <h3 class="title">${escapeHtml(e.title)}</h3>
      ${e.description ? `<p class="desc">${escapeHtml(e.description)}</p>` : ''}
    </div>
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
  if (!student.name.trim() || !student.email.trim() || !student.rollNo.trim()) {
    msg.innerHTML = banner('Please fill in your name, email and roll number.');
    return;
  }
  button.disabled = true;
  button.textContent = 'Registering…';
  try {
    const reg = await api('POST', `/api/events/${e.id}/register`, student);
    storageSet('student', JSON.stringify(student));
    storageSet('email', reg.email);
    const body = openSheet('Registration confirmed', `
      <div class="confirm-head">
        <div class="check">${ICONS.check}</div>
        <div><h3>You're registered</h3><p>Show this ticket at the venue. A copy is saved under My registrations.</p></div>
      </div>
      ${ticket(reg)}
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
list.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-id]');
  if (btn) openEvent(btn.dataset.id);
});

loadEvents();
