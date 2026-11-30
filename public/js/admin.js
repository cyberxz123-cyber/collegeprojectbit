// Admin page: login, add/edit/delete events, view registered students.
let password = sessionStorage.getItem('adminPassword') || '';
let events = [];
let editingId = null;
let currentStudents = { event: null, list: [] };

const $ = (id) => document.getElementById(id);
const dialog = $('dialog');
const form = $('event-form');
const adminApi = (method, url, body) => api(method, url, body, { 'x-admin-password': password });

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
    if (pw) showMessage($('login-msg'), err.message);
  }
}

async function loadEvents() {
  events = await adminApi('GET', '/api/admin/events');
  $('rows').innerHTML = events.map((e) => `
    <tr>
      <td><strong>${escapeHtml(e.title)}</strong><br><span class="tag">${escapeHtml(e.category)}</span></td>
      <td>${formatDate(e.date)}<br>${formatTime(e.time)}</td>
      <td>${escapeHtml(e.venue)}</td>
      <td>${e.registered} / ${e.seats}<br><small>${e.seatsLeft} left</small></td>
      <td class="actions">
        <button class="secondary small" data-action="students" data-id="${e.id}">Students</button>
        <button class="secondary small" data-action="edit" data-id="${e.id}">Edit</button>
        <button class="danger small" data-action="delete" data-id="${e.id}">Delete</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="5" class="empty">No events yet.</td></tr>';
}

function openForm(event) {
  editingId = event ? event.id : null;
  $('form-title').textContent = event ? 'Edit event' : 'Add event';
  form.reset();
  $('form-msg').className = 'hidden';
  if (event) for (const key of ['title', 'category', 'seats', 'date', 'time', 'venue', 'description']) form[key].value = event[key];
  dialog.showModal();
}

async function showStudents(id) {
  const event = events.find((e) => e.id === id);
  const list = await adminApi('GET', `/api/admin/events/${id}/registrations`);
  currentStudents = { event, list };
  $('students-panel').classList.remove('hidden');
  $('students-title').textContent = `${event.title}: ${list.length} registered`;
  $('students').innerHTML = list.map((r, i) => `
    <tr>
      <td>${i + 1}</td><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.rollNo)}</td>
      <td>${escapeHtml(r.email)}</td><td>${r.code}</td><td>${new Date(r.registeredAt).toLocaleString('en-IN')}</td>
    </tr>`).join('') || '<tr><td colspan="6" class="empty">No students registered yet.</td></tr>';
  $('students-panel').scrollIntoView({ behavior: 'smooth' });
}

function exportCsv() {
  const { event, list } = currentStudents;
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
$('export').addEventListener('click', exportCsv);
dialog.addEventListener('click', (ev) => {
  if (ev.target === dialog || ev.target.closest('[data-close]')) dialog.close();
});

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  data.seats = Number(data.seats);
  try {
    if (editingId) await adminApi('PUT', `/api/admin/events/${editingId}`, data);
    else await adminApi('POST', '/api/admin/events', data);
    dialog.close();
    loadEvents();
  } catch (err) {
    showMessage($('form-msg'), err.message);
  }
});

$('rows').addEventListener('click', async (ev) => {
  const btn = ev.target.closest('[data-action]');
  if (!btn) return;
  const event = events.find((e) => e.id === btn.dataset.id);
  if (btn.dataset.action === 'edit') openForm(event);
  if (btn.dataset.action === 'students') showStudents(event.id);
  if (btn.dataset.action === 'delete' && confirm(`Delete "${event.title}" and all its registrations?`)) {
    await adminApi('DELETE', `/api/admin/events/${event.id}`);
    $('students-panel').classList.add('hidden');
    loadEvents();
  }
});

if (password) login(password);
