// My Registrations page: look up by email, show tickets, add to calendar, cancel.
renderNav('my');

const lookup = document.getElementById('lookup');
const list = document.getElementById('list');
const msg = document.getElementById('msg');
const listTitle = document.getElementById('list-title');
let email = storageGet('email') || '';
let regs = [];

async function load() {
  if (!email) return;
  lookup.email.value = email;
  msg.innerHTML = '';
  list.innerHTML = '<div class="skeleton" style="height:260px"></div><div class="skeleton" style="height:260px"></div>';
  try {
    regs = await api('GET', `/api/registrations?email=${encodeURIComponent(email)}`);
  } catch (err) {
    list.innerHTML = '';
    msg.innerHTML = banner(err.message);
    return;
  }
  regs.sort((a, b) => (a.event.date + a.event.time).localeCompare(b.event.date + b.event.time));
  listTitle.classList.toggle('hidden', !regs.length);
  document.getElementById('count').textContent = `${regs.length} ${regs.length === 1 ? 'event' : 'events'}`;
  if (!regs.length) {
    list.innerHTML = emptyState('ticket', 'No registrations yet', `Nothing found for ${escapeHtml(email)}.`, '<a class="btn btn-primary btn-pill" href="/">Browse Events</a>');
    return;
  }
  list.innerHTML = regs.map((r, i) => `
    <div class="ticket-card reveal" style="--i:${i}">
      ${ticket(r)}
      <div class="pass-actions">
        <button class="btn btn-tinted btn-sm" data-cal="${r.code}">${ICONS.calendarAdd}Add to Calendar</button>
        <button class="btn btn-destructive btn-sm" data-cancel="${r.code}">Cancel</button>
      </div>
    </div>`).join('');
}

lookup.addEventListener('submit', (ev) => {
  ev.preventDefault();
  email = lookup.email.value.trim().toLowerCase();
  if (!email) return;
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
    title: 'Cancel Registration?',
    message: `Your seat for ${reg.event.title} will be released to other students.`,
    confirmText: 'Cancel Seat',
    destructive: true,
  });
  if (!ok) return;
  try {
    await api('DELETE', `/api/registrations/${reg.code}?email=${encodeURIComponent(email)}`);
    toast('Registration cancelled');
    load();
  } catch (err) {
    msg.innerHTML = banner(err.message);
  }
});

load();
