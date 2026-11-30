// Data layer: events + registrations kept in memory and saved to a JSON file.
// Events listed in data/events.json are loaded (and updated) every time the app starts.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CATEGORIES = ['Hackathon', 'Workshop', 'Symposium', 'Cultural', 'Other'];

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function slugify(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

// Returns a list of problems with an event (empty list = valid).
function validateEvent(e) {
  const errors = [];
  if (!e || typeof e !== 'object') return ['Event must be an object'];
  if (!e.title || typeof e.title !== 'string' || !e.title.trim()) errors.push('title is required');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date || '') || isNaN(Date.parse(e.date))) errors.push('date must be YYYY-MM-DD');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time || '')) errors.push('time must be HH:MM (24-hour)');
  if (!e.venue || typeof e.venue !== 'string' || !e.venue.trim()) errors.push('venue is required');
  if (!Number.isInteger(e.seats) || e.seats < 1) errors.push('seats must be a whole number of at least 1');
  if (e.category !== undefined && !CATEGORIES.includes(e.category)) errors.push(`category must be one of ${CATEGORIES.join(', ')}`);
  return errors;
}

function cleanEvent(e) {
  return {
    title: e.title.trim(),
    category: e.category || 'Other',
    description: (e.description || '').trim(),
    date: e.date,
    time: e.time,
    venue: e.venue.trim(),
    seats: e.seats,
  };
}

function createStore({ seedFile, storeFile } = {}) {
  let state = { events: [], registrations: [], deletedIds: [] };
  if (storeFile && fs.existsSync(storeFile)) {
    state = { ...state, ...JSON.parse(fs.readFileSync(storeFile, 'utf8')) };
  }

  function save() {
    if (!storeFile) return;
    fs.mkdirSync(path.dirname(storeFile), { recursive: true });
    fs.writeFileSync(storeFile, JSON.stringify(state, null, 2));
  }

  function findEvent(id) {
    const event = state.events.find((e) => e.id === id);
    if (!event) throw new HttpError(404, 'Event not found');
    return event;
  }

  function registeredCount(id) {
    return state.registrations.filter((r) => r.eventId === id).length;
  }

  function withSeats(event) {
    const registered = registeredCount(event.id);
    return { ...event, registered, seatsLeft: Math.max(event.seats - registered, 0) };
  }

  function uniqueId(title) {
    const base = slugify(title) || 'event';
    let id = base;
    for (let n = 2; state.events.some((e) => e.id === id); n++) id = `${base}-${n}`;
    return id;
  }

  // Load seed events from data/events.json
  if (seedFile) {
    const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
    for (const raw of seed) {
      const problems = validateEvent(raw);
      if (problems.length) throw new Error(`Invalid event "${raw.title}" in ${seedFile}: ${problems.join('; ')}`);
      const id = raw.id || slugify(raw.title);
      if (state.deletedIds.includes(id)) continue;
      const existing = state.events.find((e) => e.id === id);
      if (existing) Object.assign(existing, cleanEvent(raw));
      else state.events.push({ id, ...cleanEvent(raw) });
    }
    save();
  }

  return {
    listEvents({ upcomingOnly = false } = {}) {
      const today = new Date().toISOString().slice(0, 10);
      return state.events
        .filter((e) => !upcomingOnly || e.date >= today)
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
        .map(withSeats);
    },

    getEvent(id) {
      return withSeats(findEvent(id));
    },

    addEvent(data) {
      const problems = validateEvent(data);
      if (problems.length) throw new HttpError(400, problems.join('; '));
      const event = { id: uniqueId(data.title), ...cleanEvent(data) };
      state.events.push(event);
      save();
      return withSeats(event);
    },

    updateEvent(id, data) {
      const event = findEvent(id);
      const merged = { ...event, ...data };
      const problems = validateEvent(merged);
      if (problems.length) throw new HttpError(400, problems.join('; '));
      const registered = registeredCount(id);
      if (merged.seats < registered) {
        throw new HttpError(400, `Cannot set seats to ${merged.seats}: ${registered} students are already registered`);
      }
      Object.assign(event, cleanEvent(merged));
      save();
      return withSeats(event);
    },

    deleteEvent(id) {
      findEvent(id);
      state.events = state.events.filter((e) => e.id !== id);
      state.registrations = state.registrations.filter((r) => r.eventId !== id);
      if (!state.deletedIds.includes(id)) state.deletedIds.push(id);
      save();
    },

    register(eventId, student) {
      const event = findEvent(eventId);
      const name = String(student.name || '').trim();
      const email = String(student.email || '').trim().toLowerCase();
      const rollNo = String(student.rollNo || '').trim().toUpperCase();
      if (!name) throw new HttpError(400, 'Name is required');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'A valid email is required');
      if (!rollNo) throw new HttpError(400, 'Roll number is required');
      if (state.registrations.some((r) => r.eventId === eventId && r.email === email)) {
        throw new HttpError(409, 'You are already registered for this event');
      }
      if (registeredCount(eventId) >= event.seats) throw new HttpError(409, 'Sorry, this event is full');

      const registration = {
        code: 'REG-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
        eventId,
        name,
        email,
        rollNo,
        registeredAt: new Date().toISOString(),
      };
      state.registrations.push(registration);
      save();
      return { ...registration, event: withSeats(event) };
    },

    registrationsForStudent(email) {
      email = String(email || '').trim().toLowerCase();
      return state.registrations
        .filter((r) => r.email === email)
        .map((r) => ({ ...r, event: withSeats(findEvent(r.eventId)) }));
    },

    registrationsForEvent(eventId) {
      findEvent(eventId);
      return state.registrations.filter((r) => r.eventId === eventId);
    },

    cancelRegistration(code, email) {
      email = String(email || '').trim().toLowerCase();
      const index = state.registrations.findIndex((r) => r.code === code && r.email === email);
      if (index === -1) throw new HttpError(404, 'Registration not found');
      state.registrations.splice(index, 1);
      save();
    },
  };
}

module.exports = { createStore, validateEvent, slugify, HttpError, CATEGORIES };
