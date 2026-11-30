# EventSeeker: College Event Registration System

A web app where students browse upcoming college events, register, get a confirmation code and view their registrations. Admins add, edit and delete events, manage seats and see who registered.

[![CI](https://github.com/cyberxz123-cyber/collegeprojectbit/actions/workflows/ci.yml/badge.svg)](https://github.com/cyberxz123-cyber/collegeprojectbit/actions/workflows/ci.yml)

**Live site:** https://collegeprojectbit.vercel.app

## Features

**Students**
- View upcoming events (filter by Hackathon / Workshop / Symposium / Cultural)
- See date, time, venue, description and seats left
- Register with name, college email and roll number
- Get a confirmation code (`REG-XXXXXX`)
- View and cancel their registrations (My Registrations page), protected by the student's password

**Admin** (`/admin.html`)
- Add, edit and delete events
- Change the number of seats (can't go below the number already registered)
- View registered students per event and download them as CSV
- Remove a student from an event (frees their seat)
- Reset a student's password (gives a temporary password to pass on)

**Privacy**
- A student creates a password on their first registration; later registrations with that email need the same password
- Viewing or cancelling registrations needs email + password, so knowing someone's email is not enough
- Passwords are stored only as salted scrypt hashes

**Rules enforced by the server**
- No registering twice for the same event
- No registering when the event is full
- Invalid events (missing title, bad date, 0 seats) are rejected

## Tech stack

| Part | Tool |
|---|---|
| Backend | Node.js + Express |
| Frontend | Plain HTML, CSS, JavaScript |
| Database | Supabase (Postgres), table `app_state`, see `supabase/setup.sql` |
| Event list | `data/events.json` (merged in on every load) |
| Tests | Node's built-in test runner (`node --test`) |
| CI | GitHub Actions: install, test, Docker build, smoke test |
| Container | Docker |
| Hosting | Vercel (deploys on every push to `main`) |

## Run it locally

```bash
npm install
npm start
```

Open http://localhost:3000. The admin password is `admin123` (change it with the `ADMIN_PASSWORD` environment variable).

Run the tests:

```bash
npm test
```

Run with Docker:

```bash
docker build -t college-events .
docker run -p 3000:3000 college-events
```

## Adding an event through code

Events live in `data/events.json`. To add one, append an entry:

```json
{
  "title": "DevSprint 2026",
  "category": "Hackathon",
  "description": "A sprint-style coding challenge.",
  "date": "2027-03-10",
  "time": "09:00",
  "venue": "Main Auditorium",
  "seats": 50
}
```

Then:

```bash
git add data/events.json
git commit -m "Add DevSprint 2026 event"
git push
```

CI checks that the file is valid, runs every test and builds the Docker image, and Vercel redeploys the live site automatically.

## CI/CD pipeline

```
git push -> GitHub Actions: npm ci -> npm test -> docker build -> run container -> health check
         -> Vercel: deploys -> live URL updated (data stored in Supabase)
```

## Deploy setup (one time)

1. **Supabase:** create a project, open SQL Editor, run `supabase/setup.sql`.
2. **Vercel:** import the GitHub repo, then in Settings -> Environment Variables add:
   - `SUPABASE_URL` (Supabase -> Project Settings -> API -> Project URL)
   - `SUPABASE_SERVICE_ROLE_KEY` (same page, the secret service_role key)
   - `ADMIN_PASSWORD` (your admin password)
3. Redeploy. Open `/api/health` on the live site: it should say `"storage":"supabase"`.

Locally and in Docker the app saves to `data/store.json` unless the Supabase variables are set.

## API

| Method | Route | Who |
|---|---|---|
| GET | `/api/events` | Student: upcoming events |
| GET | `/api/events/:id` | Student: one event |
| POST | `/api/events/:id/register` | Student: register `{name, email, rollNo}` |
| POST | `/api/my/registrations` | Student: my registrations `{email, password}` |
| POST | `/api/my/registrations/:code/cancel` | Student: cancel `{email, password}` |
| DELETE | `/api/admin/registrations/:code` | Admin: remove a student from an event |
| POST | `/api/admin/students/reset-password` | Admin: reset a student password `{email}` |
| GET | `/api/admin/events` | Admin: all events |
| POST | `/api/admin/events` | Admin: add event |
| PUT | `/api/admin/events/:id` | Admin: edit event / seats |
| DELETE | `/api/admin/events/:id` | Admin: delete event |
| GET | `/api/admin/events/:id/registrations` | Admin: registered students |

Admin routes need the header `x-admin-password`.
