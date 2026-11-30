# CampusEvents: College Event Registration System

A web app where students browse upcoming college events, register, get a confirmation code and view their registrations. Admins add, edit and delete events, manage seats and see who registered.

**Live site:** _add your Render URL here_

## Features

**Students**
- View upcoming events (filter by Hackathon / Workshop / Symposium / Cultural)
- See date, time, venue, description and seats left
- Register with name, college email and roll number
- Get a confirmation code (`REG-XXXXXX`)
- View and cancel their registrations (My Registrations page)

**Admin** (`/admin.html`)
- Add, edit and delete events
- Change the number of seats (can't go below the number already registered)
- View registered students per event and download them as CSV

**Rules enforced by the server**
- No registering twice for the same event
- No registering when the event is full
- Invalid events (missing title, bad date, 0 seats) are rejected

## Tech stack

| Part | Tool |
|---|---|
| Backend | Node.js + Express |
| Frontend | Plain HTML, CSS, JavaScript |
| Data | `data/events.json` (event list) + `data/store.json` (registrations, created automatically) |
| Tests | Node's built-in test runner (`node --test`) |
| CI | GitHub Actions: install, test, Docker build, smoke test |
| Container | Docker |
| Hosting | Render (deploys the Dockerfile on every push to `main`) |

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

CI checks that the file is valid, runs every test, builds the Docker image, and Render redeploys the live site automatically.

## CI/CD pipeline

```
git push -> GitHub Actions: npm ci -> npm test -> docker build -> run container -> health check
         -> Render: builds Dockerfile -> deploys -> live URL updated
```

## API

| Method | Route | Who |
|---|---|---|
| GET | `/api/events` | Student: upcoming events |
| GET | `/api/events/:id` | Student: one event |
| POST | `/api/events/:id/register` | Student: register `{name, email, rollNo}` |
| GET | `/api/registrations?email=` | Student: my registrations |
| DELETE | `/api/registrations/:code?email=` | Student: cancel |
| GET | `/api/admin/events` | Admin: all events |
| POST | `/api/admin/events` | Admin: add event |
| PUT | `/api/admin/events/:id` | Admin: edit event / seats |
| DELETE | `/api/admin/events/:id` | Admin: delete event |
| GET | `/api/admin/events/:id/registrations` | Admin: registered students |

Admin routes need the header `x-admin-password`.
