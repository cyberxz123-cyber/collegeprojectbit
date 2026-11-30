const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { createStore } = require('../src/store');
const { createApp } = require('../src/app');

const ADMIN = { 'x-admin-password': 'test-pass', 'content-type': 'application/json' };
const JSON_HEADERS = { 'content-type': 'application/json' };

// Close every server at the end, even if a test fails before calling close().
const servers = [];
test.after(() => servers.forEach((s) => s.close()));

// Starts a fresh app (no file saving) on a random port for each test.
async function startServer() {
  const store = createStore({ seed: require('../data/events.json') });
  const server = createApp(store, { adminPassword: 'test-pass' }).listen(0);
  servers.push(server);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://localhost:${server.address().port}`;
  const call = async (method, url, body, headers = JSON_HEADERS) => {
    const res = await fetch(base + url, { method, headers, body: body && JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };
  return { call, close: () => server.close() };
}

async function addEvent(call, overrides = {}) {
  const res = await call('POST', '/api/admin/events', {
    title: 'Test Event', category: 'Workshop', date: '2099-01-01', time: '10:00', venue: 'Hall', seats: 2, ...overrides,
  }, ADMIN);
  assert.strictEqual(res.status, 201);
  return res.body;
}

const student = (n) => ({ name: `Student ${n}`, email: `s${n}@college.edu`, rollNo: `21CS00${n}`, password: `secret-${n}` });

test('lists upcoming events with seat counts', async () => {
  const { call, close } = await startServer();
  const res = await call('GET', '/api/events');
  assert.strictEqual(res.status, 200);
  assert.ok(res.body.length > 0);
  for (const e of res.body) assert.strictEqual(e.seatsLeft, e.seats);
  close();
});

test('student can register and gets a confirmation code', async () => {
  const { call, close } = await startServer();
  const event = await addEvent(call);
  const res = await call('POST', `/api/events/${event.id}/register`, student(1));
  assert.strictEqual(res.status, 201);
  assert.match(res.body.code, /^REG-[0-9A-F]{6}$/);
  assert.strictEqual(res.body.event.seatsLeft, 1);
  close();
});

test('student cannot register twice for the same event', async () => {
  const { call, close } = await startServer();
  const event = await addEvent(call);
  await call('POST', `/api/events/${event.id}/register`, student(1));
  const again = await call('POST', `/api/events/${event.id}/register`, { ...student(1), email: 'S1@COLLEGE.EDU' });
  assert.strictEqual(again.status, 409);
  close();
});

test('registration is refused when the event is full', async () => {
  const { call, close } = await startServer();
  const event = await addEvent(call, { seats: 1 });
  assert.strictEqual((await call('POST', `/api/events/${event.id}/register`, student(1))).status, 201);
  const full = await call('POST', `/api/events/${event.id}/register`, student(2));
  assert.strictEqual(full.status, 409);
  assert.match(full.body.error, /full/);
  close();
});

test('registration needs name, valid email and roll number', async () => {
  const { call, close } = await startServer();
  const event = await addEvent(call);
  const res = await call('POST', `/api/events/${event.id}/register`, { name: 'A', email: 'not-an-email', rollNo: '1' });
  assert.strictEqual(res.status, 400);
  close();
});

test('first registration creates the password, later ones must use it', async () => {
  const { call, close } = await startServer();
  const a = await addEvent(call, { title: 'Event A' });
  const b = await addEvent(call, { title: 'Event B' });
  const c = await addEvent(call, { title: 'Event C' });
  const first = await call('POST', `/api/events/${a.id}/register`, student(1));
  assert.strictEqual(first.body.newAccount, true);
  assert.ok(!JSON.stringify(first.body).includes('secret-1'), 'password is never sent back');
  // Someone else cannot register more events under this email
  const imposter = await call('POST', `/api/events/${b.id}/register`, { ...student(1), password: 'guess123' });
  assert.strictEqual(imposter.status, 401);
  const second = await call('POST', `/api/events/${c.id}/register`, student(1));
  assert.strictEqual(second.status, 201);
  assert.strictEqual(second.body.newAccount, false);
  close();
});

test('new passwords must be at least 6 characters', async () => {
  const { call, close } = await startServer();
  const event = await addEvent(call);
  assert.strictEqual((await call('POST', `/api/events/${event.id}/register`, { ...student(1), password: '123' })).status, 400);
  assert.strictEqual((await call('POST', `/api/events/${event.id}/register`, { ...student(1), password: '' })).status, 400);
  close();
});

test('student can view and cancel their registrations with email + password', async () => {
  const { call, close } = await startServer();
  const event = await addEvent(call);
  const reg = await call('POST', `/api/events/${event.id}/register`, student(1));
  const me = { email: 'S1@college.edu', password: 'secret-1' };
  const mine = await call('POST', '/api/my/registrations', me);
  assert.strictEqual(mine.status, 200);
  assert.strictEqual(mine.body.length, 1);
  assert.strictEqual(mine.body[0].event.title, 'Test Event');
  assert.strictEqual((await call('POST', `/api/my/registrations/${reg.body.code}/cancel`, me)).status, 204);
  assert.strictEqual((await call('POST', '/api/my/registrations', me)).body.length, 0);
  close();
});

test('nobody can see or cancel registrations without the password', async () => {
  const { call, close } = await startServer();
  const event = await addEvent(call);
  const reg = await call('POST', `/api/events/${event.id}/register`, student(1));
  for (const password of [undefined, '', 'wrong-pass', 'SECRET-1']) {
    const view = await call('POST', '/api/my/registrations', { email: 's1@college.edu', password });
    assert.strictEqual(view.status, 401);
    assert.ok(!JSON.stringify(view.body).includes('Student 1'), 'no data leaks in the error');
    const cancel = await call('POST', `/api/my/registrations/${reg.body.code}/cancel`, { email: 's1@college.edu', password });
    assert.strictEqual(cancel.status, 401);
  }
  // The old open endpoint is gone
  assert.notStrictEqual((await call('GET', '/api/registrations?email=s1@college.edu')).status, 200);
  // The seat is still taken
  assert.strictEqual((await call('GET', `/api/events/${event.id}`)).body.registered, 1);
  close();
});

test('one student cannot use their password to see another student', async () => {
  const { call, close } = await startServer();
  const event = await addEvent(call, { seats: 5 });
  await call('POST', `/api/events/${event.id}/register`, student(1));
  await call('POST', `/api/events/${event.id}/register`, student(2));
  const res = await call('POST', '/api/my/registrations', { email: 's2@college.edu', password: 'secret-1' });
  assert.strictEqual(res.status, 401);
  close();
});

test('passwords are stored hashed, never in plain text', async () => {
  const { createStore } = require('../src/store');
  const { memoryPersistence } = require('../src/persistence');
  const persistence = memoryPersistence();
  const store = createStore({ persistence });
  const event = await store.addEvent({ title: 'Hash Test', date: '2099-01-01', time: '10:00', venue: 'Hall', seats: 5 });
  await store.register(event.id, student(1));
  const saved = JSON.stringify(await persistence.read());
  assert.ok(!saved.includes('secret-1'));
  assert.ok(saved.includes("scrypt$"));
});

test('admin can remove a student from an event', async () => {
  const { call, close } = await startServer();
  const event = await addEvent(call, { seats: 5 });
  const reg = await call('POST', `/api/events/${event.id}/register`, student(1));
  assert.strictEqual((await call('DELETE', `/api/admin/registrations/${reg.body.code}`, null, { 'x-admin-password': 'wrong' })).status, 401);
  assert.strictEqual((await call('DELETE', `/api/admin/registrations/${reg.body.code}`, null, ADMIN)).status, 204);
  assert.strictEqual((await call('GET', `/api/events/${event.id}`)).body.registered, 0);
  assert.strictEqual((await call('DELETE', `/api/admin/registrations/${reg.body.code}`, null, ADMIN)).status, 404);
  close();
});

test('admin can change a student password to one they choose', async () => {
  const { call, close } = await startServer();
  const event = await addEvent(call);
  await call('POST', `/api/events/${event.id}/register`, student(1));
  const url = '/api/admin/students/password';
  const change = { email: 'S1@college.edu', password: 'brand-new-pass' };
  assert.strictEqual((await call('POST', url, change, { 'content-type': 'application/json', 'x-admin-password': 'wrong' })).status, 401);
  assert.strictEqual((await call('POST', url, { ...change, email: 'nobody@college.edu' }, ADMIN)).status, 404);
  assert.strictEqual((await call('POST', url, { ...change, password: '123' }, ADMIN)).status, 400);
  assert.strictEqual((await call('POST', url, change, ADMIN)).status, 200);
  assert.strictEqual((await call('POST', '/api/my/registrations', { email: 's1@college.edu', password: 'secret-1' })).status, 401, 'old password stops working');
  const mine = await call('POST', '/api/my/registrations', { email: 's1@college.edu', password: 'brand-new-pass' });
  assert.strictEqual(mine.status, 200);
  assert.strictEqual(mine.body.length, 1);
  close();
});

test('admin routes need the right password', async () => {
  const { call, close } = await startServer();
  const res = await call('POST', '/api/admin/events', { title: 'X' }, { ...JSON_HEADERS, 'x-admin-password': 'wrong' });
  assert.strictEqual(res.status, 401);
  close();
});

test('admin can add, edit and delete an event', async () => {
  const { call, close } = await startServer();
  const event = await addEvent(call, { title: 'Admin Test Event', seats: 50 });
  assert.strictEqual(event.id, 'admin-test-event');
  const edited = await call('PUT', `/api/admin/events/${event.id}`, { seats: 75, venue: 'Block C' }, ADMIN);
  assert.strictEqual(edited.body.seats, 75);
  assert.strictEqual(edited.body.venue, 'Block C');
  assert.strictEqual((await call('DELETE', `/api/admin/events/${event.id}`, null, ADMIN)).status, 204);
  assert.strictEqual((await call('GET', `/api/events/${event.id}`)).status, 404);
  close();
});

test('admin rejects invalid events', async () => {
  const { call, close } = await startServer();
  const res = await call('POST', '/api/admin/events', { title: '', date: 'tomorrow', time: '25:00', venue: '', seats: 0 }, ADMIN);
  assert.strictEqual(res.status, 400);
  close();
});

test('admin cannot cut seats below the number already registered', async () => {
  const { call, close } = await startServer();
  const event = await addEvent(call, { seats: 3 });
  await call('POST', `/api/events/${event.id}/register`, student(1));
  await call('POST', `/api/events/${event.id}/register`, student(2));
  assert.strictEqual((await call('PUT', `/api/admin/events/${event.id}`, { seats: 1 }, ADMIN)).status, 400);
  assert.strictEqual((await call('PUT', `/api/admin/events/${event.id}`, { seats: 2 }, ADMIN)).status, 200);
  close();
});

test('admin can see who registered for an event', async () => {
  const { call, close } = await startServer();
  const event = await addEvent(call);
  await call('POST', `/api/events/${event.id}/register`, student(1));
  const res = await call('GET', `/api/admin/events/${event.id}/registrations`, null, ADMIN);
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body[0].rollNo, '21CS001');
  close();
});
