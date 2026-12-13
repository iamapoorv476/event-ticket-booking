# Event Ticket Booking System

A full-stack event ticket booking application built for the Incubyte TDD kata.

- **Users** register, log in, discover upcoming events, search and filter them, book tickets, view their bookings and cancel bookings before the event starts.
- **Administrators** create, update and delete events, and add seats.

The backend is a REST API in Node.js, TypeScript, Express and PostgreSQL. It was built test-first, and the commit history shows the Red-Green-Refactor cycle. The frontend is a React single-page app styled with Tailwind CSS. Its interface is called **Marquee**.

---

## Contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Screenshots](#screenshots)
4. [Running the project locally](#running-the-project-locally)
5. [API reference](#api-reference)
6. [Business rules and how they are enforced](#business-rules-and-how-they-are-enforced)
7. [Concurrency and data consistency](#concurrency-and-data-consistency)
8. [Architecture](#architecture)
9. [Testing and test report](#testing-and-test-report)
10. [Engineering decisions and known limitations](#engineering-decisions-and-known-limitations)
11. [My AI Usage](#my-ai-usage)

---

## Features

**Users**
- Register and log in with JWT-based authentication.
- See all upcoming events, with dates and times shown in the user's local timezone.
- Search by name, venue, category, date range and price range. All filters combine with AND.
- Book tickets with a quantity picker that shows the total. The **Book** button is disabled when an event is sold out or has started.
- **My Bookings** has All, Upcoming, Past and Cancelled views. **Cancel** appears only on bookings that can still be cancelled, and asks for confirmation first.

**Administrators**
- Create, edit and delete events.
- Add seats through a dedicated endpoint.
- Validation errors appear next to the field they belong to. Duplicate event codes are rejected with a clear error. Events that have bookings cannot be deleted.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Backend | Node.js 24, TypeScript 5.9, Express 5 |
| Database | PostgreSQL 17 (Docker), Prisma 7 with the `pg` driver adapter |
| Validation | Zod 4 |
| Auth | JWT (HS256, `jsonwebtoken`), bcrypt password hashing (`bcryptjs`) |
| Backend tests | Vitest 4, Supertest, real PostgreSQL test database |
| Frontend | React 19, TypeScript, Vite 7, Tailwind CSS 4, React Router 7 |
| Frontend tests | Vitest 4 |

Every dependency is pinned to an exact version through `save-exact=true` in `.npmrc`, and both `package-lock.json` files are committed. Use `npm ci` for clean installs.

---

## Screenshots


**Login (split-screen welcome page)**
![Login page](docs/screenshots/login.png)

**Discover: page header and search filters**
![Discover page with filters](docs/screenshots/discover.png)

**Discover: event listing with Book buttons**
![Event listing](docs/screenshots/discover-events.png)

**My Bookings: status views, totals and Cancel**
![My bookings](docs/screenshots/my-bookings.png)

**Admin: manage events (edit, add seats, delete)**
![Admin event management](docs/screenshots/admin-events.png)

---

## Running the project locally

### Prerequisites

- **Node.js 24** and the npm version that comes with it.
- **Docker Desktop**, to run PostgreSQL.
- Git Bash, macOS or Linux for the shell commands below.

**A note on npm:** an older npm installed globally can crash during installation with `Cannot read properties of null (reading 'edgesOut')`. This happened during development with npm 11.5.2. Use the npm bundled with Node 24 (`npm -v` should print 11.21 or newer).

### 1. Start PostgreSQL

From the repository root:

```bash
docker compose up -d
docker compose ps
```

Wait until the `postgres` service shows `(healthy)`. The container runs on port **5433** and holds two databases: `ticket_booking` for development and `ticket_booking_test` for tests. The test database is created on first start by `database/create-test-database.sql`.

Check that the test database exists:

```bash
docker compose exec postgres psql -U ticket_booking -d ticket_booking -tAc "SELECT datname FROM pg_database WHERE datname = 'ticket_booking_test'"
```

If that prints nothing, the Docker volume already existed, so the init script didn't run. The script is idempotent and safe to run by hand; on Git Bash, keep the `MSYS_NO_PATHCONV=1` prefix:

```bash
MSYS_NO_PATHCONV=1 docker compose exec postgres psql -U ticket_booking -d ticket_booking -f /docker-entrypoint-initdb.d/create-test-database.sql
```

### 2. Backend

```bash
cd backend
npm ci
cp .env.example .env
cp .env.test.example .env.test
```

Edit `.env`:

- `JWT_SECRET`: a random string of at least 32 characters. You can generate one with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.
- `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 12 characters) and `ADMIN_NAME`: the administrator account.

Then:

```bash
npx prisma generate
npx prisma migrate deploy        # creates tables in the development database
npm run test:db:migrate          # creates tables in the test database
npx prisma db seed               # creates (or updates) the administrator account
npm run dev                      # API on http://localhost:4000
```

The seed script is the only way to get an administrator. Registration always creates an ordinary user, and a `role` field in the registration request is rejected.

### 3. Frontend

In a second terminal:

```bash
cd frontend
npm ci
npm run dev                      # app on http://localhost:5173
```

The Vite dev server forwards `/api` requests to the backend on port 4000, so no CORS configuration is needed. Log in with the administrator account from `.env`, or register a new user.

### 4. Tests

```bash
cd backend && npm test && npm run typecheck
cd ../frontend && npm test && npm run typecheck
```

The backend tests need PostgreSQL running and the test database migrated (step 2).

---

## API reference

All endpoints except register and login need `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Success |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | 201 `{ user, token }` |
| POST | `/api/auth/login` | Public | 200 `{ user, token }` |
| GET | `/api/events` | Logged in | 200, upcoming events, soonest first |
| GET | `/api/events/search` | Logged in | 200, filtered upcoming events |
| POST | `/api/events` | Admin | 201 event |
| PUT | `/api/events/:id` | Admin | 200 event |
| DELETE | `/api/events/:id` | Admin | 204 |
| POST | `/api/events/:id/book` | Logged in | 201 booking, body `{ "tickets": 2 }` |
| POST | `/api/events/:id/add-seats` | Admin | 200 event, body `{ "seats": 50 }` |
| GET | `/api/bookings/me` | Logged in | 200, the caller's bookings, newest first |
| POST | `/api/bookings/:id/cancel` | Owner only | 200, cancelled booking |

**Search query parameters** (all optional, combined with AND):

| Parameter | Meaning |
| --- | --- |
| `name`, `venue` | Case-insensitive "contains" match |
| `category` | Case-insensitive exact match |
| `from`, `to` | ISO 8601 date-times; inclusive at both ends |
| `minPrice`, `maxPrice` | Whole paise; inclusive at both ends |

**Money.** Prices and totals are integers in **paise** (₹1 = 100 paise), so no floating-point errors can creep in. The frontend shows rupees.

**Error format.** Every error has the same shape, with a stable machine-readable `code`:

```json
{ "error": { "code": "INSUFFICIENT_SEATS", "message": "Only 3 seats are available" } }
```

Validation errors also include `details: [{ field, message }]`.

| Status | Meaning |
| --- | --- |
| 400 | Invalid input |
| 401 | Missing, invalid or expired token |
| 403 | Not allowed (role or ownership) |
| 404 | Not found |
| 409 | Conflicts with the current state (duplicate code, insufficient seats, event started, already cancelled, event has bookings, seat limit) |

---

## Business rules and how they are enforced

| Rule (from the assessment) | Enforcement |
| --- | --- |
| Event codes are unique, on create and update | Unique index in PostgreSQL. Codes are trimmed and upper-cased first. A violation, including from two creates at the same moment, becomes 409 `EVENT_CODE_ALREADY_EXISTS` |
| Tickets: a whole number, at least 1, no more than the seats available; a rejected request leaves seats unchanged | Zod validation (400); a pure rule `decideBooking` checked against the locked event row (409 `INSUFFICIENT_SEATS`); a transaction rollback; `CHECK (seats_available >= 0)` as a backstop |
| Past events cannot be booked | `decideBooking`: an event has started when its start time is at or before now (409 `EVENT_ALREADY_STARTED`) |
| Each booking stores user, event, tickets, total price (price at booking time × tickets), booking time and status | `bookings` table. The total is calculated from the locked event row and stored; later price changes don't affect it |
| Only the booking's owner can cancel, and only before the event starts; cancelling returns the tickets; no second cancellation | Pure rule `assertBookingCanBeCancelled`, checked in this order: owner (403), already cancelled (409), started (409). The status change and the seat return happen in one transaction |

**Decisions where the assessment was silent:**

- Admins are created only by the seed script.
- Events may be created or updated with a past date; they simply can't be booked.
- PUT is a full update of the six details and **rejects** `seatsAvailable`. Seats change only through booking, cancellation and add-seats.
- Deleting an event that has any booking is refused (409 `EVENT_HAS_BOOKINGS`).
- Seats available can never exceed 100,000, and a ticket price can't exceed ₹1,00,000. These are safe upper bounds, not business rules.

---

## Concurrency and data consistency

Every operation that changes an event's seats is safe when requests arrive at the same moment. No booking can oversell, and no update can be lost.

- **Booking.** One transaction:
  1. `SELECT … FOR UPDATE` locks the event row.
  2. The pure rule decides the outcome using the locked, current seat count and price.
  3. The new seat count and the booking row are written.

  A concurrent booking for the same event waits at step 1, then sees the committed result.
- **Cancellation.** Locks the event row first, then the booking row, always in that order. Every operation uses the same order, which prevents deadlocks. The status is re-read under the lock, so of two simultaneous cancellations only one succeeds.
- **Add seats.** A single conditional `UPDATE … SET seats = seats + n WHERE … AND seats + n <= 100000`. PostgreSQL re-checks the condition against the latest committed value, so simultaneous additions can't exceed the limit.
- **Delete.** Locks the event row, then checks for bookings. The foreign key (`ON DELETE RESTRICT`) is a second guarantee.

The concurrency tests in `backend/tests/concurrency/` send parallel requests against real PostgreSQL:

- 20 simultaneous bookings for 5 seats
- multi-ticket bookings racing each other
- 5 simultaneous cancellations of one booking
- bookings, a cancellation and add-seats running together, after which the seat total is checked
- simultaneous seat additions near the limit

Mocks can't test this behaviour, which is why these tests use a real database.

---

## Architecture

```
backend/src/
  app.ts, server.ts, config.ts
  auth/        routes · controller · service · validation · middleware · password and token services
  events/      routes · controller · service · validation
  bookings/    routes · controller · service · validation · booking.rules.ts
  errors/      AppError and the JSON error middleware
  database/    Prisma client and Prisma error helper
frontend/src/
  api/         typed API client (the only module that calls the backend)
  auth/        session handling, auth context, login/register page
  events/      Discover page, event cards, booking form, search filter logic
  bookings/    My Bookings page, booking availability rules
  admin/       event management page and event editor
  components/  layout, form controls, dialog, notices, CSS event posters
```

**Backend layering.**

- **Controllers** validate input and map results to HTTP responses.
- **Services** run Prisma transactions and take the row locks.
- **Business decisions** live in pure rule functions (`booking.rules.ts`), which have no Express, Prisma or clock dependency. They're unit-tested on their own.
- **Persistence and transactions** are tested against a real database.

Repository interfaces and a unit-of-work abstraction were deliberately left out. Fakes can't verify transactional behaviour, so those layers would add code without adding confidence.

---

## Testing and test report

### Backend: 9 test files, 127 tests, all passing

<!-- Final run output. Re-run before submitting and replace if anything changed. -->

```
 ✓ tests/integration/booking.test.ts (31 tests)
 ✓ tests/integration/event-search.test.ts (14 tests)
 ✓ tests/concurrency/booking.concurrency.test.ts (5 tests)
 ✓ tests/integration/event-seat-limit.test.ts (2 tests)
 ✓ tests/unit/booking.rules.test.ts (15 tests)
 ✓ tests/integration/event.test.ts (29 tests)
 ✓ tests/integration/app.test.ts (16 tests)
 ✓ tests/integration/authentication.test.ts (11 tests)
 ✓ tests/unit/error.middleware.test.ts (4 tests)

 Test Files  9 passed (9)
      Tests  127 passed (127)
```

`npm run typecheck` reports no errors.

| Layer | What it covers |
| --- | --- |
| Unit | Booking rules (ticket count, start-time boundary, seat sufficiency, price snapshot, cancellation order); error middleware (generic 500, no leaked details) |
| Integration (real PostgreSQL) | Every endpoint, including: validation; duplicate codes; full PUT that rejects seats; search filters and inclusive ranges; booking and cancellation; delete blocked by bookings; database CHECK constraints; and token checks (missing, malformed, forged, expired, `alg: none` and edited tokens all get 401; a USER on an admin route gets 403) |
| Concurrency (real PostgreSQL) | Overselling, double cancellation, mixed operations and the seat limit under parallel requests |

### Frontend: 4 test files, all passing

✓ src/auth/session.test.ts (4 tests) 
✓ src/bookings/booking.availability.test.ts (13 tests) 
✓ src/formatting.test.ts (4 tests) 
✓ src/events/event.filters.test.ts (9 tests) 

Test Files 4 passed (4)
     Tests 30 passed (30)

The frontend tests cover the pure logic behind the PDF's frontend rules:

- Book disabled when sold out or started, including the exact start-time boundary
- ticket quantity limits
- when Cancel is shown, and how bookings sort into views
- search filter building and validation
- session expiry from the token
- rupee/paise formatting and parsing

### Test-driven development

Each backend feature was built as a cycle in the Git history:

1. **Red:** a commit with failing tests. Each was run and seen to fail on its assertions before any implementation existed.
2. **Green:** the minimum implementation to pass them.
3. **Refactor:** where there was something real to improve.

The frontend tests were written alongside the frontend code, not before it, because of the deadline. They test real behaviour but are not evidence of test-first development.

---

## Engineering decisions and known limitations

- **Admins can only manage upcoming events.** `GET /api/events` returns upcoming events only, as the assessment specifies, so past events don't appear in the admin screen. The backend wasn't changed for the frontend's convenience.
- **Stateless JWT.** Logging out discards the token in the browser. A token stays valid until it expires (1 hour by default) even if the user is deleted. Tokens are stored in `localStorage`, which an XSS flaw could read. React escapes all rendered text, and nothing renders raw HTML.
- **No idempotency keys.** If a booking response is lost after it was committed, a client retry creates a second booking.
- **Login timing.** Responses for an unknown email and a wrong password are identical, but an unknown email returns slightly faster, because no password comparison runs.
- **No CORS on the backend.** The frontend reaches it through Vite's proxy. A production deployment would serve both from one origin or configure CORS.
- **Not deployed.** Deployment was optional in the assessment.

---

## My AI Usage

### Tools Used

I used **Claude (Anthropic, Claude Opus 5.5, through claude.ai)** as an AI assistant throughout the development of this project.

### How I Used It

I primarily used Claude as a code-generation, planning and problem-solving assistant. I started by going through the assessment PDF, understanding the requirements and putting together an implementation plan of my own. I shared the PDF and my plan with Claude and asked it to review the approach, identify gaps, think through edge cases and suggest improvements.

Rather than directly accepting the first suggestion, I discussed the decisions with Claude, tried to understand its reasoning and considered alternative approaches. Sometimes I agreed with its suggestions, and sometimes I challenged them or changed the proposed approach based on the requirements. The final technical decisions and direction of the project remained my responsibility.

Once the approach was clear, I used Claude to help draft tests and implementation code, working through the project in smaller stages. For the backend, I followed the Red-Green approach: I first used the tests to define the expected behaviour, ran them to verify the failures, and then moved on to the implementation.

Debugging was a combination of my own efforts and AI assistance. During Phase 3, I worked through some issues independently and also used Claude's help to investigate others. I shared actual error messages and command outputs, discussed possible causes and verified the proposed fixes myself.

For the frontend, I provided the design direction, discussed the UI/UX choices and shared visual references with Claude. I used its help to develop the React components and Tailwind styling, then reviewed and tested the completed frontend flows myself in the browser.

I personally ran the commands, database migrations, tests and other development operations. I reviewed the generated code and checked the results rather than relying on Claude's claims that something was working.

All the unedited conversation histories have been included in the `prompts/` folder to maintain transparency about how AI was used throughout the project.

### Reflection

Using AI made it easier to explore different approaches, think through edge cases and move faster during implementation. However, I found that the real value was not just in generating code, but in being able to discuss technical decisions, question suggestions and refine the overall approach.

There were instances where Claude's suggestions needed correction or did not fully match the requirements. That made reviewing and verifying the output an important part of my workflow.

I treated Claude as an assistant that could help me think and execute faster, not as a replacement for my own understanding or judgement. I remained responsible for the planning, technical decisions, reviewing the code and verifying the final implementation.
