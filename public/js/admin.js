// Admin page: sign in, stats, add/edit/delete events, view registered students.
renderNav('admin');

// Kept in memory only, so refreshing or closing the page signs the admin out.
let password = '';
let events = [];

const $ = (id) => document.getElementById(id);
const adminApi = (method, url, body) => api(method, url, body, { 'x-admin-password': password });

$('add-btn').innerHTML = `${ICONS.plus}New event`;
$('login-mark').innerHTML = ICONS.mark;

async function login(pw) {
  password = pw;
  try {
    await adminApi('POST', '/api/admin/login');
    $('login-view').classList.add('hidden');
    $('admin-view').classList.remove('hidden');
    loadEvents();
  } catch (err) {
    password = '';
    if (pw) $('login-msg').innerHTML = banner(err.message);
  }
}

async function loadEvents() {
  events = await adminApi('GET', '/api/admin/events');
  const registered = events.reduce((sum, e) => sum + e.registered, 0);
  const seats = events.reduce((sum, e) => sum + e.seats, 0);
  $('stats').innerHTML = `
    <div class="stat"><small>Events</small><strong>${events.length}</strong></div>
    <div class="stat"><small>Registrations</small><strong>${registered}</strong></div>
    <div class="stat"><small>Seats filled</small><strong>${seats ? Math.round((registered / seats) * 100) : 0}%</strong><div class="bar"><i style="width:${seats ? Math.round((registered / seats) * 100) : 0}%"></i></div></div>`;
  $('count').textContent = `${events.length} total`;

  $('rows').innerHTML = events.map((e) => `
    <tr class="${daysUntil(e.date) < 0 ? 'ended' : ''}">
      <td><span class="mini-date" style="${catVar(e.category)}"><span class="m">${dateParts(e.date).m}</span><span class="d">${dateParts(e.date).d}</span></span></td>
      <td class="name">${escapeHtml(e.title)}<span class="sub">${formatDate(e.date, { weekday: 'short' })}, ${formatTime(e.time)}${daysUntil(e.date) < 0 ? ' · Ended' : ''}</span><span class="chip" style="${catVar(e.category)}"><span class="chip-icon" aria-hidden="true">${catIcon(e.category)}</span>${escapeHtml(e.category)}</span></td>
      <td>${escapeHtml(e.venue)}</td>
      <td class="num" style="min-width:120px">${seatsBlock(e).replace(seatsText(e), `${e.registered} / ${e.seats}`)}</td>
      <td class="actions">
        <button class="link-btn" data-action="students" data-id="${e.id}">Students</button>
        <button class="link-btn" data-action="edit" data-id="${e.id}">Edit</button>
        <button class="link-btn danger" data-action="delete" data-id="${e.id}">Delete</button>
      </td>
    </tr>`).join('') || `<tr><td colspan="5">${emptyState('No events yet', 'Create your first event to get started.')}</td></tr>`;
}

function openForm(event) {
  const v = (key, fallback = '') => escapeHtml(event ? event[key] : fallback);
  const categories = ['Hackathon', 'Workshop', 'Symposium', 'Cultural', 'Other'];
  const body = openSheet(event ? 'Edit event' : 'New event', `
    <form id="event-form" class="form" novalidate>
      <label class="field">Title<input name="title" required placeholder="DevSprint 2026" value="${v('title')}"></label>
      <div class="form-row">
        <label class="field">Category
          <select name="category">${categories.map((c) => `<option ${event && event.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
        </label>
        <label class="field">Total seats<input name="seats" type="number" min="1" inputmode="numeric" required placeholder="50" value="${v('seats')}"></label>
      </div>
      <div class="form-row">
        <label class="field">Date<input name="date" type="date" required value="${v('date')}"></label>
        <label class="field">Time<input name="time" type="time" required value="${v('time', '10:00')}"></label>
      </div>
      <label class="field">Venue<input name="venue" required placeholder="Main Auditorium" value="${v('venue')}"></label>
      <label class="field">Description <span class="hint">(optional)</span><textarea name="description" rows="3">${v('description')}</textarea></label>
      ${event && event.registered ? `<p style="margin:0;font-size:14px;color:var(--muted)">${event.registered} students are registered, so seats can't go below ${event.registered}.</p>` : ''}
      <div id="form-msg"></div>
      <button type="submit" class="btn btn-primary btn-block">${event ? 'Save changes' : 'Create event'}</button>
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
  const body = openSheet('Registered students', `
    <div class="sheet-poster" style="${catVar(event.category)}">
      <div class="pdate"><span class="m">${dateParts(event.date).m}</span><span class="d">${dateParts(event.date).d}</span></div>
      <div><p class="label">${list.length} registered · ${event.seatsLeft} of ${event.seats} seats left</p><h3>${escapeHtml(event.title)}</h3></div>
    </div>
    ${list.length ? `
      <div class="table-card">
        <table class="table">
          <thead><tr><th>Student</th><th>Email</th><th>Code</th><th></th></tr></thead>
          <tbody>${list.map((r) => `<tr><td class="name">${escapeHtml(r.name)}<span class="sub">${escapeHtml(r.rollNo)}</span></td><td>${escapeHtml(r.email)}</td><td class="mono">${r.code}</td>
            <td class="actions"><button class="link-btn" data-reset="${r.code}">Change password</button><button class="link-btn danger" data-remove="${r.code}">Remove</button></td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div><button class="btn" id="export">${ICONS.download}Download CSV</button></div>`
    : emptyState('No registrations yet', 'Students who register will appear here.')}`, { wide: true });

  const exportBtn = body.querySelector('#export');
  if (exportBtn) exportBtn.addEventListener('click', () => exportCsv(event, list));

  // onclick (not addEventListener) because the sheet body is reused between openings
  body.onclick = async (ev) => {
    const reset = ev.target.closest('[data-reset]');
    const remove = ev.target.closest('[data-remove]');
    if (!reset && !remove) return;
    const reg = list.find((r) => r.code === (reset ? reset.dataset.reset : remove.dataset.remove));

    if (remove) {
      const ok = await confirmAlert({
        title: `Remove ${reg.name}?`,
        message: `They will be taken off ${event.title} and their seat will be freed.`,
        confirmText: 'Remove student',
        destructive: true,
      });
      if (!ok) return;
      try {
        await adminApi('DELETE', `/api/admin/registrations/${reg.code}`);
      } catch (err) {
        return toast(err.message);
      }
      toast(`${reg.name} removed`);
      await loadEvents();
      showStudents(events.find((e) => e.id === event.id));
      return;
    }

    const newPassword = await confirmAlert({
      title: `Change password for ${reg.name}`,
      message: `Type the new password for ${reg.email}. Their old password will stop working.`,
      input: { label: 'New password (6+ characters)', type: 'text' },
      confirmText: 'Change password',
    });
    if (newPassword === null) return;
    if (newPassword.length < 6) return toast('Password must be at least 6 characters');
    try {
      await adminApi('POST', '/api/admin/students/password', { email: reg.email, password: newPassword });
    } catch (err) {
      return toast(err.message);
    }
    toast(`Password changed for ${reg.name}`);
  };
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
      title: `Delete ${event.title}?`,
      message: `This also removes its ${event.registered} registration${event.registered === 1 ? '' : 's'}. This can't be undone.`,
      confirmText: 'Delete event',
      destructive: true,
    });
    if (!ok) return;
    await adminApi('DELETE', `/api/admin/events/${event.id}`);
    toast('Event deleted');
    loadEvents();
  }
});

// Clear any password saved by older versions of this page
try { sessionStorage.removeItem('adminPassword'); } catch { /* storage unavailable */ }
