const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../src/store');
const { memoryPersistence, supabasePersistence, persistenceFromEnv } = require('../src/persistence');

const event = (title, seats = 10) => ({ title, category: 'Workshop', date: '2099-01-01', time: '10:00', venue: 'Hall', seats });

test('a new event added to events.json shows up even when saved data already exists', async () => {
  const persistence = memoryPersistence();
  const before = createStore({ seed: [event('Old Event')], persistence });
  await before.register('old-event', { name: 'A', email: 'a@college.edu', rollNo: '1', password: 'secret' });

  // Simulates a redeploy after someone added DevSprint 2026 to events.json
  const after = createStore({ seed: [event('Old Event'), event('DevSprint 2026', 50)], persistence });
  const events = await after.listEvents();
  assert.deepStrictEqual(events.map((e) => e.title), ['Old Event', 'DevSprint 2026']);
  assert.strictEqual(events[0].registered, 1, 'existing registrations are kept');
  assert.strictEqual(events[1].seats, 50);
});

test('an event deleted by the admin stays deleted after a redeploy', async () => {
  const persistence = memoryPersistence();
  await createStore({ seed: [event('Gone')], persistence }).deleteEvent('gone');
  const events = await createStore({ seed: [event('Gone')], persistence }).listEvents();
  assert.strictEqual(events.length, 0);
});

test('an event removed from events.json disappears from the site', async () => {
  const persistence = memoryPersistence();
  const before = createStore({ seed: [event('Keep'), event('DevSprint 2026')], persistence });
  await before.addEvent({ ...event('Added In Admin') });
  const events = await createStore({ seed: [event('Keep')], persistence }).listEvents();
  assert.deepStrictEqual(events.map((e) => e.title).sort(), ['Added In Admin', 'Keep'], 'admin-added events are not touched');
});

test('an event deleted by the admin comes back if it is changed in events.json', async () => {
  const persistence = memoryPersistence();
  await createStore({ seed: [event('DevSprint 2026', 50)], persistence }).deleteEvent('devsprint-2026');
  const events = await createStore({ seed: [event('DevSprint 2026', 60)], persistence }).listEvents();
  assert.strictEqual(events.length, 1);
  assert.strictEqual(events[0].seats, 100);
});

test('supabase persistence reads and writes the app_state row', async (t) => {
  const calls = [];
  let row = null;
  t.mock.method(global, 'fetch', async (url, options = {}) => {
    calls.push({ url, method: options.method || 'GET', headers: options.headers });
    if (options.method === 'POST') {
      row = JSON.parse(options.body);
      return new Response('', { status: 201 });
    }
    return new Response(JSON.stringify(row ? [{ data: row.data }] : []), { status: 200, headers: { 'content-type': 'application/json' } });
  });

  const db = supabasePersistence('https://abc.supabase.co/', 'secret-key');
  assert.strictEqual(await db.read(), null);
  await db.write({ events: [], registrations: [] });
  assert.deepStrictEqual(await db.read(), { events: [], registrations: [] });

  assert.strictEqual(calls[0].url, 'https://abc.supabase.co/rest/v1/app_state?id=eq.main&select=data');
  assert.strictEqual(calls[0].headers.apikey, 'secret-key');
  assert.strictEqual(calls[0].headers.authorization, undefined);
  assert.strictEqual(supabaseHeadersFor('eyJhbGci.legacy').authorization, 'Bearer eyJhbGci.legacy');
  assert.strictEqual(calls[1].method, 'POST');
  assert.strictEqual(row.id, 'main');
});

// Captures the headers supabasePersistence sends for a given key.
function supabaseHeadersFor(key) {
  let sent;
  const original = global.fetch;
  global.fetch = (url, options) => { sent = options.headers; return Promise.resolve(new Response('[]')); };
  supabasePersistence('https://abc.supabase.co', key).read();
  global.fetch = original;
  return sent;
}

test('supabase errors are reported, not ignored', async (t) => {
  t.mock.method(global, 'fetch', async () => new Response('relation "app_state" does not exist', { status: 404 }));
  await assert.rejects(supabasePersistence('https://abc.supabase.co', 'k').read(), /app_state/);
});

test('storage is chosen from environment variables', () => {
  assert.strictEqual(persistenceFromEnv({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' }).name, 'supabase');
  assert.strictEqual(persistenceFromEnv({ VERCEL: '1' }).name, 'memory');
  assert.strictEqual(persistenceFromEnv({}).name, 'file');
});

test('supabase URL is fixed up if a dashboard link was pasted', () => {
  const { projectUrl } = require('../src/persistence');
  assert.strictEqual(projectUrl('https://supabase.com/dashboard/project/abcxyz123/settings/api'), 'https://abcxyz123.supabase.co');
  assert.strictEqual(projectUrl('https://abcxyz123.supabase.co/'), 'https://abcxyz123.supabase.co');
  assert.strictEqual(projectUrl('https://abcxyz123.supabase.co/rest/v1/'), 'https://abcxyz123.supabase.co');
});

test('an event deleted by the admin, removed from the file, then added back identically shows up again', async () => {
  const persistence = memoryPersistence();
  await createStore({ seed: [event('DevSprint 2026', 50)], persistence }).deleteEvent('devsprint-2026');
  await createStore({ seed: [], persistence }).listEvents();
  const events = await createStore({ seed: [event('DevSprint 2026', 50)], persistence }).listEvents();
  assert.strictEqual(events.length, 1);
});
