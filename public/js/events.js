// Events page: featured next event, search + category filter, event sheet with registration.
renderNav('events');

let events = [];
let filter = 'All';
let query = '';

const grid = document.getElementById('events');
const featured = document.getElementById('featured');
const filters = document.getElementById('filters');

document.getElementById('today').textContent = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
document.getElementById('search-icon').outerHTML = ICONS.search;

async function loadEvents() {
  try {
    events = await api('GET', '/api/events');
  } catch (err) {
    grid.innerHTML = banner(`Could not load events: ${err.message}`);
    return;
  }
  renderFeatured();
  renderFilters();
  renderEvents();
}

function renderFeatured() {
  const next = events.find((e) => e.seatsLeft > 0) || events[0];
  if (!next) {
    featured.innerHTML = '';
    return;
  }
  featured.innerHTML = `
    <article class="featured" style="--c:${catColor(next.category)}">
      <div>
        <p class="eyebrow">Next up · ${relativeDay(next.date)}</p>
        <h2>${escapeHtml(next.title)}</h2>
        ${next.description ? `<p class="desc">${escapeHtml(next.description)}</p>` : ''}
        ${metaRow(next)}
        <div class="actions">
          <button class="btn btn-primary btn-pill" data-id="${next.id}">${next.seatsLeft ? 'Register' : 'View details'}</button>
          ${seatsCapsule(next)}
        </div>
      </div>
      ${dateTile(next.date, 'lg')}
    </article>`;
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

  document.getElementById('count').textContent = `${shown.length} ${shown.length === 1 ? 'event' : 'events'}`;

  if (!events.length) {
    grid.innerHTML = emptyState('calendar', 'No upcoming events', 'New events will show up here as soon as they are announced.');
    return;
  }
  if (!shown.length) {
    grid.innerHTML = emptyState('search', 'No results', 'Try a different search or category.');
    return;
  }
  grid.innerHTML = shown.map((e) => `
    <button class="event-card" data-id="${e.id}" aria-label="${escapeHtml(e.title)}, ${formatDate(e.date)}">
      ${dateTile(e.date)}
      <div>
        ${catLabel(e.category)}
        <h3>${escapeHtml(e.title)}</h3>
        <div class="meta-row">
          <span>${ICONS.clock}${formatDate(e.date, { weekday: 'long' })}, ${formatTime(e.time)}</span>
          <span>${ICONS.pin}${escapeHtml(e.venue)}</span>
        </div>
      </div>
      <div class="foot">
        ${seatsCapsule(e)}
        ${seatsMeter(e)}
        ${ICONS.chevron.replace('<svg', '<svg class="chev"')}
      </div>
    </button>`).join('');
}

function openEvent(id) {
  const e = events.find((x) => x.id === id);
  const saved = JSON.parse(storageGet('student') || '{}');
  const body = openSheet('Event Details', `
    <div class="sheet-hero">
      ${dateTile(e.date, 'lg')}
      <div>${catLabel(e.category)}<h3>${escapeHtml(e.title)}</h3></div>
    </div>
    ${e.description ? `<p class="desc">${escapeHtml(e.description)}</p>` : ''}
    <div class="group">
      <div class="list-row">${ICONS.calendar}<div class="grow"><div class="title">${formatDate(e.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div><div class="sub">${relativeDay(e.date)}</div></div></div>
      <div class="list-row">${ICONS.clock}<div class="grow"><div class="title">${formatTime(e.time)}</div></div></div>
      <div class="list-row">${ICONS.pin}<div class="grow"><div class="title">${escapeHtml(e.venue)}</div></div></div>
      <div class="list-row">${ICONS.people}<div class="grow"><div class="title">${e.seatsLeft} of ${e.seats} seats available</div><div style="margin-top:6px">${seatsMeter(e)}</div></div></div>
    </div>
    ${e.seatsLeft === 0 ? banner('This event is full. Check back in case someone cancels.') : `
    <form id="register-form" novalidate>
      <p class="group-label">Register</p>
      <div class="group">
        <label class="field"><span>Name</span><input name="name" required autocomplete="name" placeholder="Full name" value="${escapeHtml(saved.name)}"></label>
        <label class="field"><span>Email</span><input name="email" type="email" required autocomplete="email" placeholder="you@college.edu" value="${escapeHtml(saved.email)}"></label>
        <label class="field"><span>Roll No.</span><input name="rollNo" required placeholder="21CS042" value="${escapeHtml(saved.rollNo)}"></label>
      </div>
      <p class="footnote">Use your college email. You will need it to view your registrations.</p>
      <div id="form-msg" style="margin-top:14px"></div>
      <button type="submit" class="btn btn-primary btn-block" style="margin-top:14px">Register</button>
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
    setSheetTitle('Confirmed');
    const body = openSheet('Confirmed', `
      <div class="success-head">
        <div class="tick">${ICONS.check}</div>
        <h2>You're in!</h2>
        <p>Show this ticket at the venue.</p>
      </div>
      ${ticket(reg)}
      <div class="pass-actions" style="padding:0">
        <button class="btn btn-tinted" id="add-cal">${ICONS.calendarAdd}Add to Calendar</button>
        <a class="btn btn-gray" href="/my.html" style="text-decoration:none">${ICONS.ticket}My Registrations</a>
      </div>`);
    body.querySelector('#add-cal').addEventListener('click', () => addToCalendar(reg.event));
    loadEvents();
  } catch (err) {
    msg.innerHTML = banner(err.message);
    button.disabled = false;
    button.textContent = 'Register';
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
