const path = require('path');
const { createStore } = require('./store');
const { createApp } = require('./app');

const PORT = process.env.PORT || 3000;
const store = createStore({
  seedFile: path.join(__dirname, '..', 'data', 'events.json'),
  storeFile: process.env.STORE_FILE || path.join(__dirname, '..', 'data', 'store.json'),
});
const app = createApp(store, { adminPassword: process.env.ADMIN_PASSWORD || 'admin123' });

app.listen(PORT, () => console.log(`College Events running at http://localhost:${PORT}`));
