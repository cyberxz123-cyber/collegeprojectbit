// My registrations page: sign in with email + password, show tickets, add to calendar, cancel.
renderNav('my');

const lookup = document.getElementById('lookup');
const list = document.getElementById('list');
const msg = document.getElementById('msg');
let email = storageGet('email') || '';
let password = ''; // kept in memory only, never saved in the browser
let regs = [];

async function load() {
  if (!email || !password) return;
  msg.innerHTML = '';
  const button = lookup.querySelector('button[type=submit]');
  setBusy(button, true, 'Signing in…');
  try {
    regs = await api('POST', '/api/my/registrations', { email, password });
  } catch (err) {
    list.innerHTML = '';
    msg.innerHTML = banner(err.message);
    return;
  } finally {
    setBusy(button, false, 'Show my registrations');
  }
  regs.sort((a, b) => (a.event.date + a.event.time).localeCompare(b.event.date + b.event.time));
  if (!regs.length) {
    list.innerHTML = `<div style="grid-column:1/-1">${emptyState('No registrations yet', 'You have no upcoming registrations.', '<a class="btn" href="/">Browse events</a>', ICONS.ticketIcon)}</div>`;
    return;
  }
  list.innerHTML = regs.map((r) => `
    <div class="ticket-item">
      ${ticket(r)}
      <div class="ticket-actions">
        <button class="btn btn-sm" data-cal="${r.code}">${ICONS.calendarAdd}Add to calendar</button>
        <button class="btn btn-sm btn-danger" data-cancel="${r.code}">Cancel registration</button>
      </div>
    </div>`).join('');
}

lookup.addEventListener('submit', (ev) => {
  ev.preventDefault();
  email = lookup.email.value.trim().toLowerCase();
  password = lookup.password.value;
  if (!email || !password) {
    msg.innerHTML = banner('Enter both your email and your password.');
    return;
  }
  storageSet('email', email);
  load();
});

list.addEventListener('click', async (ev) => {
  const cal = ev.target.closest('[data-cal]');
  if (cal) return addToCalendar(regs.find((r) => r.code === cal.dataset.cal).event);

  const btn = ev.target.closest('[data-cancel]');
  if (!btn) return;
  const reg = regs.find((r) => r.code === btn.dataset.cancel);
  const ok = await confirmAlert({
    title: 'Cancel this registration?',
    message: `Your seat for ${reg.event.title} will be released to other students.`,
    confirmText: 'Cancel registration',
    destructive: true,
  });
  if (!ok) return;
  try {
    await api('POST', `/api/my/registrations/${reg.code}/cancel`, { email, password });
    toast('Registration cancelled');
    load();
  } catch (err) {
    msg.innerHTML = banner(err.message);
  }
});

if (email) {
  lookup.email.value = email;
  lookup.password.focus();
}
