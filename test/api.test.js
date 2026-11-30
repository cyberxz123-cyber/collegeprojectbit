const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { createStore } = require('../src/store');
const { createApp } = require('../src/app');

const ADMIN = { 'x-admin-password': 'test-pass', 'content-type': 'application/json' };
const JSON_HEADERS = { 'content-type': 'application/json' };

// Starts a fresh app (no file saving) on a random port for each test.
async function startServer() {
  const store = createStore({ seedFile: path.join(__dirname, '..', 'data', 'events.json') });
  const server = createApp(store, { adminPassword: 'test-pass' }).listen(0);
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

const student = (n) => ({ name: `Student ${n}`, email: `s${n}@college.edu`, rollNo: `21CS00${n}` });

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

test('student can view and cancel their registrations', async () => {
  const { call, close } = await startServer();
  const event = await addEvent(call);
  const reg = await call('POST', `/api/events/${event.id}/register`, student(1));
  const mine = await call('GET', '/api/registrations?email=s1@college.edu');
  assert.strictEqual(mine.body.length, 1);
  assert.strictEqual(mine.body[0].event.title, 'Test Event');
  assert.strictEqual((await call('DELETE', `/api/registrations/${reg.body.code}?email=s1@college.edu`)).status, 204);
  assert.strictEqual((await call('GET', '/api/registrations?email=s1@college.edu')).body.length, 0);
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
  const event = await addEvent(call, { title: 'DevSprint 2026', seats: 50 });
  assert.strictEqual(event.id, 'devsprint-2026');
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
