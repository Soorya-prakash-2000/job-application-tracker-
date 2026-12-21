# Job Application Tracker

A full-stack Job Application Tracker built with **HTML5, CSS3, Vanilla JavaScript, Node.js, Express.js, and SQLite (`node:sqlite`)**.

## Features

1. **User Authentication**: Secure registration and login using `bcryptjs` password hashing and JWT (`jsonwebtoken`).
2. **Add Job Applications**: Record company, position, status, job type, location, salary, applied date, posting URL, and notes.
3. **Edit & Delete Applications**: Full modal-based editing, inline quick status switching, and confirmation-guarded deletion.
4. **Status Tracking**: Track applications across `Applied`, `Interview`, `Selected`, and `Rejected`.
5. **Search & Filter**: Live debounced search across company, position, and location, combined with status filter pills and sorting.
6. **Dashboard Statistics**: Real-time summary cards, pipeline progress bar, and response / interview / selection rate metrics.
7. **SQLite Persistence**: Zero-config embedded relational database storing users and job applications with foreign-key constraints and indexes.
8. **Resume Upload & Download**: Attach PDF (`.pdf`) or Word (`.doc`, `.docx`) resumes (up to 5 MB) to any application and download, replace, or remove them anytime.

## Project Structure

```
.
├── src/
│   ├── config/
│   │   ├── db.js                   # SQLite connection & migration runner trigger
│   │   └── uploads.js              # Resume validation, storage & cleanup helper
│   ├── database/
│   │   ├── migrations/
│   │   │   ├── 001_initial_schema.sql # Versioned SQL schema migration
│   │   │   └── 002_add_resume_columns.sql # Adds resume metadata columns
│   │   ├── migrator.js             # Tracks & applies SQL migrations
│   │   └── seed.js                 # Idempotent demo user & sample data seeder
│   ├── controllers/
│   │   ├── authController.js       # Auth request handlers
│   │   └── applicationController.js# Job application CRUD & stats handlers
│   ├── middleware/
│   │   └── auth.js                 # JWT authentication middleware
│   ├── models/
│   │   ├── User.js                 # SQLite user data-access & password hashing
│   │   └── JobApplication.js       # SQLite job application queries & stats
│   ├── routes/
│   │   ├── auth.js                 # /api/auth/* route definitions
│   │   └── applications.js         # /api/applications/* route definitions
│   └── app.js                      # Express app setup & middleware
├── public/
│   ├── index.html                  # Single-page Bootstrap 5 frontend UI
│   └── js/
│       ├── api.js                  # API client wrapper
│       ├── auth.js                 # Login & registration UI handlers
│       └── app.js                  # Dashboard, stats, filters, and CRUD modals
├── data/
│   └── job_tracker.db              # SQLite database file (created on startup)
├── tests/
│   └── api.test.js                 # Automated API, SQLite, and frontend tests
├── .env.example                    # Environment variable template
├── server.js                       # Application entry point
└── package.json
```

## Getting Started

1. **Configure environment variables** (already pre-populated in `.env` for local development):
   ```env
   PORT=5000
   SQLITE_DB_PATH=./data/job_tracker.db
   JWT_SECRET=change_this_to_a_strong_random_secret_key
   ```
2. **Install dependencies & start the server** (requires Node.js 22.5+ for built-in `node:sqlite`):
   ```bash
   npm install
   npm start
   ```
   The SQLite database file and pending migrations run automatically on startup.
3. **(Optional) Run migrations or seed demo data manually:**
   ```bash
   npm run migrate   # Apply any pending SQL files in src/database/migrations/
   npm run seed      # Insert demo account (demo@example.com / password123) & sample jobs
   ```
4. Open [http://localhost:5000](http://localhost:5000) in your browser.

## Running Tests

```bash
npm test
```
