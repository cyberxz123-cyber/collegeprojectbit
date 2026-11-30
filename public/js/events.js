// Events page: list upcoming events, show details, register.
let events = [];
let filter = 'All';

const grid = document.getElementById('events');
const empty = document.getElementById('empty');
const filters = document.getElementById('filters');
const dialog = document.getElementById('dialog');
const dialogBody = document.getElementById('dialog-body');

async function loadEvents() {
  try {
    events = await api('GET', '/api/events');
  } catch (err) {
    grid.innerHTML = `<div class="msg error">Could not load events: ${escapeHtml(err.message)}</div>`;
    return;
  }
  renderFilters();
  renderEvents();
}

function renderFilters() {
  const categories = ['All', ...new Set(events.map((e) => e.category))];
  filters.innerHTML = categories
    .map((c) => `<button class="chip ${c === filter ? 'active' : ''}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`)
    .join('');
}

function renderEvents() {
  const shown = events.filter((e) => filter === 'All' || e.category === filter);
  empty.classList.toggle('hidden', shown.length > 0);
  grid.innerHTML = shown.map((e) => `
    <article class="card">
      <span class="tag">${escapeHtml(e.category)}</span>
      <h3>${escapeHtml(e.title)}</h3>
      ${eventMeta(e)}
      ${seatsBar(e)}
      <button data-id="${e.id}">${e.seatsLeft === 0 ? 'View details' : 'View & Register'}</button>
    </article>`).join('');
}

function openEvent(id) {
  const e = events.find((x) => x.id === id);
  const saved = JSON.parse(storageGet('student') || '{}');
  dialogBody.innerHTML = `
    <div class="dialog-head">
      <div><span class="tag">${escapeHtml(e.category)}</span><h2>${escapeHtml(e.title)}</h2></div>
      <button class="close" aria-label="Close" data-close>&times;</button>
    </div>
    ${e.description ? `<p class="desc">${escapeHtml(e.description)}</p>` : ''}
    ${eventMeta(e)}
    ${seatsBar(e)}
    ${e.seatsLeft === 0 ? '<div class="msg error">This event is full.</div>' : `
    <form id="register-form">
      <label>Full name <input name="name" required value="${escapeHtml(saved.name)}"></label>
      <div class="row">
        <label>College email <input name="email" type="email" required value="${escapeHtml(saved.email)}"></label>
        <label>Roll number <input name="rollNo" required value="${escapeHtml(saved.rollNo)}"></label>
      </div>
      <div id="form-msg" class="hidden"></div>
      <button type="submit">Register</button>
    </form>`}`;
  dialog.showModal();

  const form = document.getElementById('register-form');
  if (form) form.addEventListener('submit', (ev) => submitRegistration(ev, e));
}

async function submitRegistration(ev, e) {
  ev.preventDefault();
  const form = ev.target;
  const button = form.querySelector('button[type=submit]');
  const student = Object.fromEntries(new FormData(form));
  button.disabled = true;
  try {
    const reg = await api('POST', `/api/events/${e.id}/register`, student);
    storageSet('student', JSON.stringify(student));
    storageSet('email', reg.email);
    dialogBody.innerHTML = `
      <div class="confirm">
        <div class="check">${ICONS.check}</div>
        <h2>You're registered!</h2>
        <p class="desc">${escapeHtml(reg.event.title)} &middot; ${formatDate(reg.event.date)} at ${formatTime(reg.event.time)} &middot; ${escapeHtml(reg.event.venue)}</p>
        <p class="desc">Your confirmation code</p>
        <div class="code">${reg.code}</div>
        <p class="desc">Show this code at the venue. You can see all your events under My Registrations.</p>
        <button data-close>Done</button>
      </div>`;
    loadEvents();
  } catch (err) {
    showMessage(document.getElementById('form-msg'), err.message);
    button.disabled = false;
  }
}

filters.addEventListener('click', (ev) => {
  const chip = ev.target.closest('[data-cat]');
  if (!chip) return;
  filter = chip.dataset.cat;
  renderFilters();
  renderEvents();
});
grid.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-id]');
  if (btn) openEvent(btn.dataset.id);
});
dialog.addEventListener('click', (ev) => {
  if (ev.target === dialog || ev.target.closest('[data-close]')) dialog.close();
});

loadEvents();
