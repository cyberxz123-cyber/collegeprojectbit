// HTTP routes. Students use /api/events and /api/registrations, admins use /api/admin/*.
const express = require('express');
const path = require('path');

function createApp(store, { adminPassword = 'admin123' } = {}) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // Wraps a route so thrown errors become JSON responses.
  const route = (fn) => (req, res) => {
    try {
      fn(req, res);
    } catch (err) {
      res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong' });
      if (!err.status) console.error(err);
    }
  };

  const requireAdmin = (req, res, next) => {
    if (req.get('x-admin-password') === adminPassword) return next();
    res.status(401).json({ error: 'Wrong admin password' });
  };

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

  // ---------- Students ----------
  app.get('/api/events', route((req, res) => res.json(store.listEvents({ upcomingOnly: true }))));
  app.get('/api/events/:id', route((req, res) => res.json(store.getEvent(req.params.id))));
  app.post('/api/events/:id/register', route((req, res) => res.status(201).json(store.register(req.params.id, req.body || {}))));
  app.get('/api/registrations', route((req, res) => res.json(store.registrationsForStudent(req.query.email))));
  app.delete('/api/registrations/:code', route((req, res) => {
    store.cancelRegistration(req.params.code, req.query.email);
    res.status(204).end();
  }));

  // ---------- Admin ----------
  app.post('/api/admin/login', requireAdmin, (req, res) => res.json({ ok: true }));
  app.get('/api/admin/events', requireAdmin, route((req, res) => res.json(store.listEvents())));
  app.post('/api/admin/events', requireAdmin, route((req, res) => res.status(201).json(store.addEvent(req.body || {}))));
  app.put('/api/admin/events/:id', requireAdmin, route((req, res) => res.json(store.updateEvent(req.params.id, req.body || {}))));
  app.delete('/api/admin/events/:id', requireAdmin, route((req, res) => {
    store.deleteEvent(req.params.id);
    res.status(204).end();
  }));
  app.get('/api/admin/events/:id/registrations', requireAdmin, route((req, res) => res.json(store.registrationsForEvent(req.params.id))));

  return app;
}

module.exports = { createApp };
