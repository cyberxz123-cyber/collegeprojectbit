// My registrations page: email + access key, show tickets, add to calendar, cancel.
renderNav('my');

const lookup = document.getElementById('lookup');
const list = document.getElementById('list');
const msg = document.getElementById('msg');
let email = storageGet('email') || '';
let accessKey = email ? savedKey(email) : '';
let regs = [];

async function load() {
  if (!email || !accessKey) return;
  lookup.email.value = email;
  lookup.accessKey.value = accessKey;
  msg.innerHTML = '';
  try {
    regs = await api('POST', '/api/my/registrations', { email, accessKey });
  } catch (err) {
    list.innerHTML = '';
    msg.innerHTML = banner(err.message);
    return;
  }
  saveKey(email, accessKey); // the key worked, so remember it on this device
  regs.sort((a, b) => (a.event.date + a.event.time).localeCompare(b.event.date + b.event.time));
  if (!regs.length) {
    list.innerHTML = `<div style="grid-column:1/-1">${emptyState('No registrations yet', 'You have no upcoming registrations.', '<a class="btn" href="/">Browse events</a>')}</div>`;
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
  accessKey = lookup.accessKey.value.trim();
  if (!email || !accessKey) {
    msg.innerHTML = banner('Enter both your email and your access key.');
    return;
  }
  storageSet('email', email);
  load();
});

// Fill in the saved key when a known email is typed
lookup.email.addEventListener('change', () => {
  const key = savedKey(lookup.email.value.trim());
  if (key && !lookup.accessKey.value) lookup.accessKey.value = key;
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
    await api('POST', `/api/my/registrations/${reg.code}/cancel`, { email, accessKey });
    toast('Registration cancelled');
    load();
  } catch (err) {
    msg.innerHTML = banner(err.message);
  }
});

if (email) lookup.email.value = email;
load();
