// Events page: hero with countdown, search + category filter, event sheet with registration.
renderNav('events');

let events = [];
let filter = 'All';
let query = '';
let countdownTimer = null;

const grid = document.getElementById('events');
const featured = document.getElementById('featured');
const filters = document.getElementById('filters');

document.getElementById('today').textContent = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
document.getElementById('search-icon').outerHTML = ICONS.search;

async function loadEvents({ animate = true } = {}) {
  try {
    events = await api('GET', '/api/events');
  } catch (err) {
    featured.innerHTML = '';
    grid.innerHTML = banner(`Could not load events: ${err.message}`);
    return;
  }
  renderFeatured();
  renderFilters();
  renderEvents(animate);
}

function renderFeatured() {
  const next = events.find((e) => e.seatsLeft > 0) || events[0];
  clearInterval(countdownTimer);
  if (!next) {
    featured.innerHTML = '';
    return;
  }
  featured.innerHTML = `
    <article class="hero cover reveal" style="${coverStyle(next)}">
      ${coverGlyph(next.category)}
      <div class="hero-inner">
        <div>
          <p class="eyebrow"><span class="dot"></span>Next up · ${escapeHtml(next.category)}</p>
          <h2>${escapeHtml(next.title)}</h2>
          ${next.description ? `<p class="desc">${escapeHtml(next.description)}</p>` : ''}
          <div class="chips">
            <span class="glass-chip">${ICONS.calendar}${formatDate(next.date, { weekday: 'short', day: 'numeric', month: 'long' })}</span>
            <span class="glass-chip">${ICONS.clock}${formatTime(next.time)}</span>
            <span class="glass-chip">${ICONS.pin}${escapeHtml(next.venue)}</span>
          </div>
          <div class="actions">
            <button class="btn btn-white btn-pill btn-lg" data-id="${next.id}">${next.seatsLeft ? 'Register Now' : 'View Details'}${ICONS.arrow}</button>
            <span class="glass-chip">${next.seatsLeft} of ${next.seats} seats left</span>
          </div>
        </div>
        <div class="countdown" aria-label="Time until the event starts">
          <div><b data-unit="d">0</b><small>Days</small></div>
          <div><b data-unit="h">0</b><small>Hours</small></div>
          <div><b data-unit="m">0</b><small>Mins</small></div>
          <div><b data-unit="s">0</b><small>Secs</small></div>
        </div>
      </div>
    </article>`;

  const target = new Date(`${next.date}T${next.time}:00`).getTime();
  const tick = () => {
    const left = Math.max(target - Date.now(), 0);
    const parts = { d: left / 86400000, h: (left / 3600000) % 24, m: (left / 60000) % 60, s: (left / 1000) % 60 };
    for (const [unit, value] of Object.entries(parts)) {
      const el = featured.querySelector(`[data-unit="${unit}"]`);
      if (el) el.textContent = String(Math.floor(value)).padStart(unit === 'd' ? 1 : 2, '0');
    }
  };
  tick();
  countdownTimer = setInterval(tick, 1000);
}

function renderFilters() {
  const categories = ['All', ...new Set(events.map((e) => e.category))];
  filters.innerHTML = categories
    .map((c) => `<button type="button" data-cat="${escapeHtml(c)}" aria-pressed="${c === filter}">${escapeHtml(c)}</button>`)
    .join('');
  requestAnimationFrame(() => updateSegmented(filters));
}

function renderEvents(animate = true) {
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
  grid.innerHTML = shown.map((e, i) => `
    <button class="ecard ${animate ? 'reveal' : ''}" style="--i:${i}" data-id="${e.id}" aria-label="${escapeHtml(e.title)}, ${formatDate(e.date)}">
      <div class="cover" style="${coverStyle(e)}">
        ${coverGlyph(e.category)}
        <span class="glass-chip">${escapeHtml(e.category)}</span>
        ${glassDate(e.date)}
      </div>
      <div class="ecard-body">
        <h3>${escapeHtml(e.title)}</h3>
        <div class="meta-row">
          <span>${ICONS.clock}${formatDate(e.date, { weekday: 'long' })}, ${formatTime(e.time)}</span>
          <span>${ICONS.pin}${escapeHtml(e.venue)}</span>
        </div>
        <div class="foot">
          ${seatsCapsule(e)}
          ${seatsMeter(e)}
          <span class="go">${ICONS.arrow}</span>
        </div>
      </div>
    </button>`).join('');
}

function openEvent(id) {
  const e = events.find((x) => x.id === id);
  const saved = JSON.parse(storageGet('student') || '{}');
  const body = openSheet('Event Details', `
    <div class="sheet-cover cover" style="${coverStyle(e)}">
      ${coverGlyph(e.category)}
      <span class="glass-chip" style="align-self:flex-start">${escapeHtml(e.category)} · ${relativeDay(e.date)}</span>
      <h3>${escapeHtml(e.title)}</h3>
    </div>
    ${e.description ? `<p class="desc">${escapeHtml(e.description)}</p>` : ''}
    <div class="group">
      <div class="list-row">${ICONS.calendar}<div class="grow"><div class="title">${formatDate(e.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div><div class="sub">${relativeDay(e.date)}</div></div></div>
      <div class="list-row">${ICONS.clock}<div class="grow"><div class="title">${formatTime(e.time)}</div></div></div>
      <div class="list-row">${ICONS.pin}<div class="grow"><div class="title">${escapeHtml(e.venue)}</div></div></div>
      <div class="list-row">${ICONS.people}<div class="grow"><div class="title">${e.seatsLeft} of ${e.seats} seats available</div><div style="margin-top:8px">${seatsMeter(e)}</div></div></div>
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
    const body = openSheet('Confirmed', `
      <div class="success-head burst">
        ${burst()}
        <div class="tick">${ICONS.check}</div>
        <h2>You're in!</h2>
        <p>Show this ticket at the venue.</p>
      </div>
      ${ticket(reg)}
      <div class="pass-actions">
        <button class="btn btn-tinted" id="add-cal">${ICONS.calendarAdd}Add to Calendar</button>
        <a class="btn btn-gray" href="/my.html">${ICONS.ticket}My Registrations</a>
      </div>`);
    body.querySelector('#add-cal').addEventListener('click', () => addToCalendar(reg.event));
    loadEvents({ animate: false });
  } catch (err) {
    msg.innerHTML = banner(err.message);
    button.disabled = false;
    button.textContent = 'Register';
  }
}

filters.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-cat]');
  if (!btn || btn.dataset.cat === filter) return;
  filter = btn.dataset.cat;
  for (const b of filters.querySelectorAll('[data-cat]')) b.setAttribute('aria-pressed', b === btn);
  updateSegmented(filters);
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
window.addEventListener('resize', () => updateSegmented(filters));

loadEvents();
