// My registrations page: look up by email, show tickets, add to calendar, cancel.
renderNav('my');

const lookup = document.getElementById('lookup');
const list = document.getElementById('list');
const msg = document.getElementById('msg');
let email = storageGet('email') || '';
let regs = [];

async function load() {
  if (!email) return;
  lookup.email.value = email;
  msg.innerHTML = '';
  try {
    regs = await api('GET', `/api/registrations?email=${encodeURIComponent(email)}`);
  } catch (err) {
    list.innerHTML = '';
    msg.innerHTML = banner(err.message);
    return;
  }
  regs.sort((a, b) => (a.event.date + a.event.time).localeCompare(b.event.date + b.event.time));
  if (!regs.length) {
    list.innerHTML = `<div style="grid-column:1/-1">${emptyState('No registrations yet', `Nothing found for ${escapeHtml(email)}.`, '<a class="btn" href="/">Browse events</a>')}</div>`;
    return;
  }
  list.innerHTML = regs.map((r) => `
    <div class="ticket-item fade">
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
    title: 'Cancel this registration?',
    message: `Your seat for ${reg.event.title} will be released to other students.`,
    confirmText: 'Cancel registration',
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
