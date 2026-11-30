// Runs the app as a normal server (locally and in Docker).
const { createStore } = require('./store');
const { createApp } = require('./app');
const { persistenceFromEnv } = require('./persistence');

const PORT = process.env.PORT || 3000;
const store = createStore({ seed: require('../data/events.json'), persistence: persistenceFromEnv() });
const app = createApp(store, { adminPassword: process.env.ADMIN_PASSWORD || 'admin123' });

app.listen(PORT, () => console.log(`College Events running at http://localhost:${PORT} (storage: ${store.storage})`));
