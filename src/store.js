// Data layer: events + registrations.
// Events listed in data/events.json are merged in every time data is loaded,
// so adding an event to that file and deploying makes it appear on the site.
const crypto = require('crypto');
const { memoryPersistence } = require('./persistence');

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
  if (e.image && !validImage(e.image)) errors.push('image must be an http(s) link or an uploaded JPEG/PNG/WebP under 400 KB');
  return errors;
}

// Cover image: a web link, a file in public/ ("/images/x.jpg"), or a small uploaded picture (data URL)
const MAX_IMAGE_CHARS = 550000; // about 400 KB once base64-decoded
function validImage(image) {
  if (typeof image !== 'string') return false;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) return image.length <= MAX_IMAGE_CHARS;
  return /^(https?:\/\/|\/)[^\s"'<>]+$/.test(image) && image.length <= 2000;
}

function cleanEvent(e) {
  // image is only included when set, so events without one keep their old signature
  const image = typeof e.image === 'string' ? e.image.trim() : '';
  return {
    title: e.title.trim(),
    category: e.category || 'Other',
    description: (e.description || '').trim(),
    date: e.date,
    time: e.time,
    venue: e.venue.trim(),
    seats: e.seats,
    ...(image ? { image } : {}),
  };
}

// ---------- Student passwords ----------
// A student creates a password on their first registration. Later registrations,
// viewing and cancelling all need email + that password.
// Stored as a salted scrypt hash, never as the password itself.
const MIN_PASSWORD = 6;
const WRONG_LOGIN = 'Wrong email or password';

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `scrypt$${salt}$${crypto.scryptSync(password, salt, 32).toString('hex')}`;
}

function passwordMatches(student, password) {
  if (!student || !student.passwordHash || typeof password !== 'string' || !password) return false;
  const [, salt, hash] = student.passwordHash.split('$');
  const a = Buffer.from(hash, 'hex');
  const b = crypto.scryptSync(password, salt, 32);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function createStore({ seed = [], persistence = memoryPersistence() } = {}) {
  for (const raw of seed) {
    const problems = validateEvent(raw);
    if (problems.length) throw new Error(`Invalid event "${raw.title}" in events.json: ${problems.join('; ')}`);
  }

  const seedId = (raw) => raw.id || slugify(raw.title);
  const seedIds = new Set(seed.map(seedId));
  // Identifies one version of a file event. Deleting it in Admin hides that version;
  // if the file entry is later changed (e.g. added again), the new version shows up.
  const seedSignature = (raw) => `${seedId(raw)}@${crypto.createHash('sha1').update(JSON.stringify(cleanEvent(raw))).digest('hex').slice(0, 10)}`;

  async function load() {
    const state = { events: [], registrations: [], deletedIds: [], students: [], ...((await persistence.read()) || {}) };
    // events.json is the source of truth for its events: removed from the file = removed from the site
    state.events = state.events.filter((e) => !e.fromFile || seedIds.has(e.id));
    // Forget admin deletions of events that are no longer in the file, so adding them back later works
    const deletedBefore = state.deletedIds.length;
    state.deletedIds = state.deletedIds.filter((d) => !d.includes('@') || seedIds.has(d.split('@')[0]));
    let dirty = state.deletedIds.length !== deletedBefore;
    for (const raw of seed) {
      const id = seedId(raw);
      if (state.deletedIds.includes(seedSignature(raw))) continue;
      const existing = state.events.find((e) => e.id === id);
      if (existing && !existing.fromFile) dirty = true; // tag events saved before this tag existed
      if (existing) Object.assign(existing, cleanEvent(raw), { fromFile: true });
      else state.events.push({ id, ...cleanEvent(raw), fromFile: true });
    }
    if (dirty) await persistence.write(state);
    return state;
  }

  // Load, change, save.
  async function change(fn) {
    const state = await load();
    const result = fn(state);
    await persistence.write(state);
    return result;
  }

  function findEvent(state, id) {
    const event = state.events.find((e) => e.id === id);
    if (!event) throw new HttpError(404, 'Event not found');
    return event;
  }

  function registeredCount(state, id) {
    return state.registrations.filter((r) => r.eventId === id).length;
  }

  function withSeats(state, event) {
    const registered = registeredCount(state, event.id);
    return { ...event, registered, seatsLeft: Math.max(event.seats - registered, 0) };
  }

  function uniqueId(state, title) {
    const base = slugify(title) || 'event';
    let id = base;
    for (let n = 2; state.events.some((e) => e.id === id); n++) id = `${base}-${n}`;
    return id;
  }

  return {
    storage: persistence.name,

    async listEvents({ upcomingOnly = false } = {}) {
      const state = await load();
      const today = new Date().toISOString().slice(0, 10);
      return state.events
        .filter((e) => !upcomingOnly || e.date >= today)
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
        .map((e) => withSeats(state, e));
    },

    async getEvent(id) {
      const state = await load();
      return withSeats(state, findEvent(state, id));
    },

    addEvent(data) {
      const problems = validateEvent(data);
      if (problems.length) throw new HttpError(400, problems.join('; '));
      return change((state) => {
        const event = { id: uniqueId(state, data.title), ...cleanEvent(data) };
        state.events.push(event);
        return withSeats(state, event);
      });
    },

    updateEvent(id, data) {
      return change((state) => {
        const event = findEvent(state, id);
        const merged = { ...event, ...data };
        const problems = validateEvent(merged);
        if (problems.length) throw new HttpError(400, problems.join('; '));
        const registered = registeredCount(state, id);
        if (merged.seats < registered) {
          throw new HttpError(400, `Cannot set seats to ${merged.seats}: ${registered} students are already registered`);
        }
        delete event.image; // so clearing the image removes it
        Object.assign(event, cleanEvent(merged));
        return withSeats(state, event);
      });
    },

    deleteEvent(id) {
      return change((state) => {
        findEvent(state, id);
        state.events = state.events.filter((e) => e.id !== id);
        state.registrations = state.registrations.filter((r) => r.eventId !== id);
        const fromFile = seed.find((raw) => seedId(raw) === id);
        if (fromFile && !state.deletedIds.includes(seedSignature(fromFile))) state.deletedIds.push(seedSignature(fromFile));
      });
    },

    register(eventId, student) {
      const name = String(student.name || '').trim();
      const email = String(student.email || '').trim().toLowerCase();
      const rollNo = String(student.rollNo || '').trim().toUpperCase();
      if (!name) throw new HttpError(400, 'Name is required');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'A valid email is required');
      if (!rollNo) throw new HttpError(400, 'Roll number is required');
      const password = typeof student.password === 'string' ? student.password : '';
      if (!password) throw new HttpError(400, 'Password is required');

      return change((state) => {
        const event = findEvent(state, eventId);
        // Existing student: the password must match. New student: it becomes their password.
        const existing = state.students.find((s) => s.email === email);
        if (existing && !passwordMatches(existing, password)) {
          throw new HttpError(401, 'This email already has a password. Enter the one you created on your first registration.');
        }
        if (!existing && password.length < MIN_PASSWORD) {
          throw new HttpError(400, `Password must be at least ${MIN_PASSWORD} characters`);
        }
        if (state.registrations.some((r) => r.eventId === eventId && r.email === email)) {
          throw new HttpError(409, 'You are already registered for this event');
        }
        if (registeredCount(state, eventId) >= event.seats) throw new HttpError(409, 'Sorry, this event is full');

        const registration = {
          code: 'REG-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
          eventId,
          name,
          email,
          rollNo,
          registeredAt: new Date().toISOString(),
        };
        state.registrations.push(registration);

        if (!existing) state.students.push({ email, passwordHash: hashPassword(password), createdAt: registration.registeredAt });
        return { ...registration, event: withSeats(state, event), newAccount: !existing };
      });
    },

    async registrationsForStudent(email, password) {
      email = String(email || '').trim().toLowerCase();
      const state = await load();
      if (!passwordMatches(state.students.find((s) => s.email === email), password)) throw new HttpError(401, WRONG_LOGIN);
      return state.registrations
        .filter((r) => r.email === email && state.events.some((e) => e.id === r.eventId))
        .map((r) => ({ ...r, event: withSeats(state, findEvent(state, r.eventId)) }));
    },

    // Admin: remove one student from an event (frees the seat).
    removeRegistration(code) {
      return change((state) => {
        const index = state.registrations.findIndex((r) => r.code === code);
        if (index === -1) throw new HttpError(404, 'Registration not found');
        state.registrations.splice(index, 1);
      });
    },

    // Admin: change a student's password to one the admin chooses.
    setPassword(email, password) {
      email = String(email || '').trim().toLowerCase();
      if (typeof password !== 'string' || password.length < MIN_PASSWORD) {
        throw new HttpError(400, `Password must be at least ${MIN_PASSWORD} characters`);
      }
      return change((state) => {
        const student = state.students.find((s) => s.email === email);
        if (!student) throw new HttpError(404, 'No student account with that email');
        student.passwordHash = hashPassword(password);
        student.passwordChangedAt = new Date().toISOString();
        return { email };
      });
    },

    async registrationsForEvent(eventId) {
      const state = await load();
      findEvent(state, eventId);
      return state.registrations.filter((r) => r.eventId === eventId);
    },

    cancelRegistration(code, email, password) {
      email = String(email || '').trim().toLowerCase();
      return change((state) => {
        if (!passwordMatches(state.students.find((s) => s.email === email), password)) throw new HttpError(401, WRONG_LOGIN);
        const index = state.registrations.findIndex((r) => r.code === code && r.email === email);
        if (index === -1) throw new HttpError(404, 'Registration not found');
        state.registrations.splice(index, 1);
      });
    },
  };
}

module.exports = { createStore, validateEvent, slugify, HttpError, CATEGORIES };
