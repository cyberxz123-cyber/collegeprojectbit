// Checks data/events.json so a bad edit fails CI instead of breaking the live site.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const { validateEvent, slugify } = require('../src/store');

const events = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'events.json'), 'utf8'));

test('events.json is a non-empty list', () => {
  assert.ok(Array.isArray(events));
  assert.ok(events.length > 0);
});

test('every event in events.json is valid', () => {
  for (const event of events) {
    assert.deepStrictEqual(validateEvent(event), [], `Problem with "${event.title}"`);
  }
});

test('event titles are unique', () => {
  const ids = events.map((e) => e.id || slugify(e.title));
  assert.strictEqual(new Set(ids).size, ids.length, 'Two events have the same title');
});
