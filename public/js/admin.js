// Admin page: sign in, stats, add/edit/delete events, view registered students.
renderNav('admin');

let password = sessionStorage.getItem('adminPassword') || '';
let events = [];

const $ = (id) => document.getElementById(id);
const adminApi = (method, url, body) => api(method, url, body, { 'x-admin-password': password });

$('lock-icon').innerHTML = ICONS.lock;
$('add-btn').innerHTML = `${ICONS.plus}New Event`;
$('logout').innerHTML = `${ICONS.logout}Sign Out`;

async function login(pw) {
  password = pw;
  try {
    await adminApi('POST', '/api/admin/login');
    sessionStorage.setItem('adminPassword', pw);
    $('login-view').classList.add('hidden');
    $('admin-view').classList.remove('hidden');
    loadEvents();
  } catch (err) {
    sessionStorage.removeItem('adminPassword');
    if (pw) {
      $('login-msg').innerHTML = banner(err.message);
      $('login').classList.remove('shake');
      void $('login').offsetWidth; // restart the animation
      $('login').classList.add('shake');
    }
  }
}

async function loadEvents() {
  events = await adminApi('GET', '/api/admin/events');
  const registered = events.reduce((sum, e) => sum + e.registered, 0);
  const seats = events.reduce((sum, e) => sum + e.seats, 0);
  $('stats').innerHTML = `
    <div class="stat reveal" style="--i:0"><small>${ICONS.calendar}Events</small><strong id="st-events">0</strong></div>
    <div class="stat reveal" style="--i:1"><small>${ICONS.people}Registrations</small><strong id="st-regs">0</strong></div>
    <div class="stat reveal" style="--i:2"><small>${ICONS.ticket}Seats Filled</small><strong id="st-fill">0%</strong></div>`;
  countUp($('st-events'), events.length);
  countUp($('st-regs'), registered);
  countUp($('st-fill'), seats ? Math.round((registered / seats) * 100) : 0, '%');
  $('count').textContent = `${events.length} total`;

  $('rows').innerHTML = events.map((e, i) => `
    <div class="list-row reveal" style="--i:${i + 3}">
      <div class="thumb cover" style="${coverStyle(e)}"><div><small>${toDate(e.date).toLocaleDateString('en-IN', { month: 'short' })}</small><b>${toDate(e.date).getDate()}</b></div></div>
      <div class="grow">
        <div class="title">${escapeHtml(e.title)}</div>
        <div class="sub">${escapeHtml(e.category)} · ${formatTime(e.time)} · ${escapeHtml(e.venue)}${daysUntil(e.date) < 0 ? ' · Ended' : ''}</div>
      </div>
      <div class="seat-cell">${e.registered} / ${e.seats}${seatsMeter(e)}</div>
      <div class="row-actions">
        <button class="icon-btn" data-action="students" data-id="${e.id}" title="Registered students" aria-label="Registered students for ${escapeHtml(e.title)}">${ICONS.people}</button>
        <button class="icon-btn" data-action="edit" data-id="${e.id}" title="Edit" aria-label="Edit ${escapeHtml(e.title)}">${ICONS.pencil}</button>
        <button class="icon-btn danger" data-action="delete" data-id="${e.id}" title="Delete" aria-label="Delete ${escapeHtml(e.title)}">${ICONS.trash}</button>
      </div>
    </div>`).join('') || emptyState('calendar', 'No events yet', 'Create your first event to get started.');
}

function openForm(event) {
  const v = (key, fallback = '') => escapeHtml(event ? event[key] : fallback);
  const categories = ['Hackathon', 'Workshop', 'Symposium', 'Cultural', 'Other'];
  const body = openSheet(event ? 'Edit Event' : 'New Event', `
    <form id="event-form" novalidate>
      <div class="group">
        <label class="field"><span>Title</span><input name="title" required placeholder="DevSprint 2026" value="${v('title')}"></label>
        <label class="field"><span>Category</span>
          <select name="category">${categories.map((c) => `<option ${event && event.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
        </label>
      </div>
      <p class="group-label" style="margin-top:20px">When &amp; Where</p>
      <div class="group">
        <label class="field"><span>Date</span><input name="date" type="date" required value="${v('date')}"></label>
        <label class="field"><span>Time</span><input name="time" type="time" required value="${v('time', '10:00')}"></label>
        <label class="field"><span>Venue</span><input name="venue" required placeholder="Main Auditorium" value="${v('venue')}"></label>
      </div>
      <p class="group-label" style="margin-top:20px">Capacity</p>
      <div class="group">
        <label class="field"><span>Total Seats</span><input name="seats" type="number" min="1" inputmode="numeric" required placeholder="50" value="${v('seats')}"></label>
      </div>
      ${event ? `<p class="footnote">${event.registered} already registered. Seats can't go below that.</p>` : ''}
      <p class="group-label" style="margin-top:20px">Description</p>
      <div class="group">
        <label class="field"><span class="sr-only">Description</span><textarea name="description" rows="3" placeholder="What students should know">${v('description')}</textarea></label>
      </div>
      <div id="form-msg" style="margin-top:14px"></div>
      <button type="submit" class="btn btn-primary btn-block" style="margin-top:14px">${event ? 'Save Changes' : 'Create Event'}</button>
    </form>`);

  body.querySelector('#event-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const data = Object.fromEntries(new FormData(ev.target));
    data.seats = Number(data.seats);
    try {
      if (event) await adminApi('PUT', `/api/admin/events/${event.id}`, data);
      else await adminApi('POST', '/api/admin/events', data);
      closeSheet();
      toast(event ? 'Changes saved' : 'Event created');
      loadEvents();
    } catch (err) {
      body.querySelector('#form-msg').innerHTML = banner(err.message);
    }
  });
}

async function showStudents(event) {
  const list = await adminApi('GET', `/api/admin/events/${event.id}/registrations`);
  const body = openSheet('Registered Students', `
    <div class="sheet-cover cover" style="${coverStyle(event)};height:150px">
      ${coverGlyph(event.category)}
      <span class="glass-chip" style="align-self:flex-start">${escapeHtml(event.category)} · ${formatDate(event.date)}</span>
      <h3>${escapeHtml(event.title)}</h3>
    </div>
    <div class="stats">
      <div class="stat"><small>Registered</small><strong>${list.length}</strong></div>
      <div class="stat"><small>Seats Left</small><strong>${event.seatsLeft}</strong></div>
      <div class="stat"><small>Capacity</small><strong>${event.seats}</strong></div>
    </div>
    ${list.length ? `
      <div class="group table-wrap">
        <table class="table">
          <thead><tr><th>#</th><th>Name</th><th>Roll No.</th><th>Email</th><th>Code</th></tr></thead>
          <tbody>${list.map((r, i) => `<tr><td>${i + 1}</td><td><span class="avatar" style="background:${AVATAR_COLORS[hashString(r.email) % AVATAR_COLORS.length]}">${escapeHtml(initials(r.name))}</span>${escapeHtml(r.name)}</td><td>${escapeHtml(r.rollNo)}</td><td>${escapeHtml(r.email)}</td><td class="mono">${r.code}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <button class="btn btn-tinted btn-block" id="export">${ICONS.download}Download CSV</button>`
    : emptyState('people', 'No registrations yet', 'Students who register will appear here.')}`, { wide: true });

  const exportBtn = body.querySelector('#export');
  if (exportBtn) exportBtn.addEventListener('click', () => exportCsv(event, list));
}

function exportCsv(event, list) {
  const rows = [['Name', 'Roll No', 'Email', 'Code', 'Registered At'], ...list.map((r) => [r.name, r.rollNo, r.email, r.code, r.registeredAt])];
  const csv = rows.map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  link.download = `${event.id}-registrations.csv`;
  link.click();
}

$('login').addEventListener('submit', (ev) => {
  ev.preventDefault();
  login(ev.target.password.value);
});
$('logout').addEventListener('click', () => {
  sessionStorage.removeItem('adminPassword');
  location.reload();
});
$('add-btn').addEventListener('click', () => openForm(null));

$('rows').addEventListener('click', async (ev) => {
  const btn = ev.target.closest('[data-action]');
  if (!btn) return;
  const event = events.find((e) => e.id === btn.dataset.id);
  if (btn.dataset.action === 'edit') openForm(event);
  if (btn.dataset.action === 'students') showStudents(event);
  if (btn.dataset.action === 'delete') {
    const ok = await confirmAlert({
      title: `Delete "${event.title}"?`,
      message: `This also removes its ${event.registered} registration${event.registered === 1 ? '' : 's'}. This can't be undone.`,
      confirmText: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    await adminApi('DELETE', `/api/admin/events/${event.id}`);
    toast('Event deleted');
    loadEvents();
  }
});

if (password) login(password);
