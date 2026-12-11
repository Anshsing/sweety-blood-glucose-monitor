# Sweety – Blood Glucose Tracker

A simple web app where a diabetes patient records up to 4 blood glucose readings per day and views daily, month-to-date, and previous-month reports.

## Tech Stack
- **Backend**: Node.js, Express, PostgreSQL (`pg`), `bcrypt`, `jsonwebtoken`
- **Frontend**: React (Vite)
- **Tests**: Jest + Supertest

## Setup

### 1. Environment Variables
Copy `.env.example` to `.env` in the project root and update `DATABASE_URL` and `JWT_SECRET`:
```bash
cp .env.example .env
```

### 2. Database Setup
Create a PostgreSQL database named `sweety`:
```sql
CREATE DATABASE sweety;
```
The server automatically creates the `users` and `readings` tables on startup.

### 3. Install & Run Server
```bash
cd server
npm install
npm run seed   # Optional: creates demo user (demo@sweety.app / password123) + sample readings
npm run dev
```

### 4. Install & Run Client
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### 5. Run Tests
```bash
cd server
npm test
```

## Notes
- **Assumptions**:
  - Dates are handled as `YYYY-MM-DD` strings in the user's local date to avoid timezone shifts.
  - Authentication uses a JWT stored in `localStorage` for simplicity.
- **What I'd improve with more time**:
  - Add React Testing Library tests for the reading form.
  - Add a line chart for monthly trends and pagination on `GET /readings`.
  - Add a `docker-compose.yml` for one-command Postgres + app startup.
