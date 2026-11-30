// My Registrations page: look up by email, cancel a registration.
const lookup = document.getElementById('lookup');
const list = document.getElementById('list');
const msg = document.getElementById('msg');
let email = storageGet('email') || '';

async function load() {
  if (!email) return;
  lookup.email.value = email;
  msg.classList.add('hidden');
  try {
    const regs = await api('GET', `/api/registrations?email=${encodeURIComponent(email)}`);
    if (!regs.length) {
      list.innerHTML = '<div class="empty">No registrations found for this email. <a href="/">Browse events</a></div>';
      return;
    }
    list.innerHTML = regs.map((r) => `
      <article class="card">
        <span class="tag">${escapeHtml(r.event.category)}</span>
        <h3>${escapeHtml(r.event.title)}</h3>
        ${eventMeta(r.event)}
        <div class="meta"><div>Confirmation code: <strong>${r.code}</strong></div></div>
        <button class="danger" data-code="${r.code}">Cancel registration</button>
      </article>`).join('');
  } catch (err) {
    showMessage(msg, err.message);
  }
}

lookup.addEventListener('submit', (ev) => {
  ev.preventDefault();
  email = lookup.email.value.trim().toLowerCase();
  storageSet('email', email);
  load();
});

list.addEventListener('click', async (ev) => {
  const btn = ev.target.closest('[data-code]');
  if (!btn || !confirm('Cancel this registration? Your seat will be released.')) return;
  try {
    await api('DELETE', `/api/registrations/${btn.dataset.code}?email=${encodeURIComponent(email)}`);
    load();
  } catch (err) {
    showMessage(msg, err.message);
  }
});

load();
