// Vercel entry point: every /api/* request is sent here (see vercel.json).
// The pages in public/ are served by Vercel directly.
const { createStore } = require('../src/store');
const { createApp } = require('../src/app');
const { persistenceFromEnv } = require('../src/persistence');

const store = createStore({ seed: require('../data/events.json'), persistence: persistenceFromEnv() });

module.exports = createApp(store, { adminPassword: process.env.ADMIN_PASSWORD || 'admin123' });
