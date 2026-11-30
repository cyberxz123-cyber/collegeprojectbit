// HTTP routes. Students use /api/events and /api/registrations, admins use /api/admin/*.
const express = require('express');
const path = require('path');

function createApp(store, { adminPassword = 'admin123' } = {}) {
  const app = express();
  app.use(express.json({ limit: '1mb' })); // room for an uploaded cover image
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // Wraps a route so thrown errors become JSON responses.
  const route = (fn) => async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong' });
      if (!err.status) console.error(err);
    }
  };

  const requireAdmin = (req, res, next) => {
    if (req.get('x-admin-password') === adminPassword) return next();
    res.status(401).json({ error: 'Wrong admin password' });
  };

  // Also checks the database connection, so setup problems are easy to spot.
  app.get('/api/health', async (req, res) => {
    try {
      await store.listEvents();
      res.json({ status: 'ok', storage: store.storage });
    } catch (err) {
      res.status(503).json({ status: 'error', storage: store.storage, error: err.message });
    }
  });

  // ---------- Students ----------
  app.get('/api/events', route(async (req, res) => res.json(await store.listEvents({ upcomingOnly: true }))));
  app.get('/api/events/:id', route(async (req, res) => res.json(await store.getEvent(req.params.id))));
  app.post('/api/events/:id/register', route(async (req, res) => res.status(201).json(await store.register(req.params.id, req.body || {}))));
  // Email + password go in the request body (POST) so they never appear in URLs or logs.
  app.post('/api/my/registrations', route(async (req, res) => {
    const { email, password } = req.body || {};
    res.json(await store.registrationsForStudent(email, password));
  }));
  app.post('/api/my/registrations/:code/cancel', route(async (req, res) => {
    const { email, password } = req.body || {};
    await store.cancelRegistration(req.params.code, email, password);
    res.status(204).end();
  }));

  // ---------- Admin ----------
  app.post('/api/admin/login', requireAdmin, (req, res) => res.json({ ok: true }));
  app.get('/api/admin/events', requireAdmin, route(async (req, res) => res.json(await store.listEvents())));
  app.post('/api/admin/events', requireAdmin, route(async (req, res) => res.status(201).json(await store.addEvent(req.body || {}))));
  app.put('/api/admin/events/:id', requireAdmin, route(async (req, res) => res.json(await store.updateEvent(req.params.id, req.body || {}))));
  app.delete('/api/admin/events/:id', requireAdmin, route(async (req, res) => {
    await store.deleteEvent(req.params.id);
    res.status(204).end();
  }));
  app.get('/api/admin/events/:id/registrations', requireAdmin, route(async (req, res) => res.json(await store.registrationsForEvent(req.params.id))));
  app.delete('/api/admin/registrations/:code', requireAdmin, route(async (req, res) => {
    await store.removeRegistration(req.params.code);
    res.status(204).end();
  }));
  app.post('/api/admin/students/password', requireAdmin, route(async (req, res) => {
    const { email, password } = req.body || {};
    res.json(await store.setPassword(email, password));
  }));

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  return app;
}

module.exports = { createApp };
