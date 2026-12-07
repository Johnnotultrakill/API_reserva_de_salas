[Leia em português](README.md)

# Room Booking System

A web app for booking rooms at a school. Users create an account, log in and book rooms in free time slots; administrators create and manage the rooms. The project is split into a **REST API** (Node.js + Express + SQLite) and a **React** front end.

<!-- Add a screenshot here: ![Main screen](docs/screen.png) -->

## Features

- User sign-up and login, with hashed passwords (bcrypt) and JWT sessions (2-hour expiry)
- Two roles: **regular** (books rooms and cancels their own bookings) and **admin** (manages rooms and can cancel any booking)
- Room CRUD: room number, capacity, type and equipment
- Bookings with validation: start before end, no dates in the past, room must exist and be active
- **Time conflict detection:** the API rejects a booking that overlaps another one for the same room (back-to-back bookings such as 2-3 pm and 3-4 pm are allowed)
- A room that has bookings cannot be deleted
- Bookings can be filtered by room and by date

## Tech stack

| Layer | Technologies |
|---|---|
| API | Node.js, Express |
| Database | SQLite (`sqlite3`) |
| Authentication | bcrypt, jsonwebtoken, dotenv |
| Front end | React, Vite |

## Project structure

```
project/
├── server.js              # room and booking routes
├── banco.js               # SQLite connection and table creation
├── routes/
│   └── auth.js            # /auth/registro and /auth/login
├── middleware/
│   └── auth.js            # autenticar (JWT) and apenasAdmin
├── frontend/              # React app (Vite)
│   └── src/               # App, Login, Cadastro, Salas, Reservas
├── .env.example           # environment variable template
└── package.json
```

## Getting started

**Requirements:** Node.js 20 or newer.

### 1. API

```bash
npm install
cp .env.example .env       # on Windows: copy .env.example .env
```

Open `.env` and replace the value of `JWT_SECRET`. To generate a secure secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Start the server:

```bash
node server.js
```

The API runs at `http://localhost:3000` and creates the `salas.db` file with its tables on the first run.

### 2. Front end

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite forwards the `/auth`, `/salas` and `/reservas` calls to the API on port 3000 (proxy set up in `frontend/vite.config.js`).

### 3. Creating the first administrator

Every sign-up through the API creates a **regular** user, on purpose, so nobody can promote themselves. To create the first admin:

1. Sign up normally from the **Create account** screen.
2. Stop the API and promote the account in the database (with the SQLite CLI or DB Browser for SQLite):

   ```sql
   UPDATE usuarios SET perfil = 'admin' WHERE email = 'your@email.com';
   ```

3. Start the API again and **log in once more**: the role is stored inside the token, so your old token still says "regular".

## Environment variables

| Variable | Description |
|---|---|
| `JWT_SECRET` | Secret used to sign tokens. Use a long random value and never publish it. |

## API routes

Every route except `/auth/*` requires the header `Authorization: Bearer <token>`.

### Authentication

| Method | Route | Description | Access |
|---|---|---|---|
| POST | `/auth/registro` | Creates a user (`nome`, `email`, `senha` with 6+ characters) | Public |
| POST | `/auth/login` | Returns `{ "token": "..." }` | Public |

### Rooms

| Method | Route | Description | Access |
|---|---|---|---|
| GET | `/salas` | Lists rooms | Logged in |
| GET | `/salas/:id` | Gets one room | Logged in |
| POST | `/salas` | Creates a room (`numero_sala` and `capacidade` required; `recursos` and `tipo_sala` optional) | Admin |
| PATCH | `/salas/:id` | Updates only the fields sent | Admin |
| DELETE | `/salas/:id` | Deletes a room (blocked if it has bookings) | Admin |

### Bookings

| Method | Route | Description | Access |
|---|---|---|---|
| POST | `/reservas` | Creates a booking (`sala_id`, `inicio`, `fim`) | Logged in |
| GET | `/reservas` | Lists bookings. Optional filters: `?sala_id=1&data=2026-12-10` | Logged in |
| DELETE | `/reservas/:id` | Cancels a booking (booking owner or admin only) | Logged in |

Example of creating a booking:

```http
POST /reservas
Authorization: Bearer <token>
Content-Type: application/json

{
  "sala_id": 1,
  "inicio": "2026-12-10T14:00:00",
  "fim": "2026-12-10T15:00:00"
}
```

### Status codes used

| Code | When |
|---|---|
| 200 / 201 | Success / resource created |
| 400 | Invalid data (empty field, negative capacity, date in the past, start after end) |
| 401 | No token, invalid or expired token, wrong email or password |
| 403 | Logged in but not allowed (admin route, or cancelling someone else's booking) |
| 404 | Room or booking not found |
| 409 | Conflict: room number or email already registered, time slot already booked, room has bookings |
| 500 | Internal error |

## Design decisions

- **Password hashing with bcrypt** and a single "invalid email or password" message at login, so the API does not reveal which emails exist.
- **The booking's `usuario_id` comes from the token**, never from the request body, so nobody can book on behalf of someone else.
- **The role never comes from the sign-up body**, so nobody can register as an admin.
- **Parameterized queries** (`?`) in every query, to prevent SQL injection.
- **Dates stored in UTC** (ISO 8601), which keeps time comparisons correct regardless of the user's time zone.
- **Room number stored as text**, to accept codes such as "A-101" or "Lab 2".
- **Foreign keys enabled** (`PRAGMA foreign_keys = ON`), because SQLite turns them off by default.

## Known limitations and next steps

- [ ] Automated tests (Jest + Supertest)
- [ ] Transaction when creating a booking, so two simultaneous requests cannot both pass the conflict check
- [ ] Room editing and user management in the UI
- [ ] Calendar view of bookings
- [ ] Deployment (the host needs a persistent disk for `salas.db`)
- [ ] Migration to PostgreSQL

## Author

**[Your name]** · [LinkedIn](https://www.linkedin.com/) · [GitHub](https://github.com/)
