# 🏋️ BookIt API

[![CI](https://github.com/aymenebk/coach-booking-api/actions/workflows/ci.yml/badge.svg)](https://github.com/aymenebk/coach-booking-api/actions/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js-24-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?style=flat-square&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-635BFF?style=flat-square&logo=stripe&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)

A REST API for a fitness coaching booking platform. Coaches list their services and available time slots, clients book and pay online.

Built to practice Node.js / Express / MongoDB (MVC architecture, JWT auth, centralized error handling, online payments).

---

## ✨ Features

- 🔐 **Auth** — Signup, login, JWT, role-based access (client / coach / admin)
- 🏋️ **Services** — CRUD for coaching services, with filtering, sorting and pagination
- 📅 **Availabilities** — Coaches manage their open time slots
- 📖 **Bookings** — Atomic slot reservation: two clients booking at the same time can never get the same slot
- 💳 **Payments** — Secure online payment via Stripe (Checkout + webhook)
- ⭐ **Reviews** — Ratings and comments, with automatic average calculation
- 📧 **Emails** — Automated notifications (welcome, booking confirmation)
- 🛡️ **Security** — Helmet, rate limiting, NoSQL-injection filtering, field whitelists on updates
- 📘 **Docs** — Interactive Swagger UI at `/api-docs`
- 🧪 **Tests** — 30+ integration tests (Jest + Supertest + in-memory MongoDB), run by GitHub Actions

---

## 🛠️ Tech Stack

Node.js · Express 5 · MongoDB Atlas + Mongoose · JWT + bcrypt · Stripe · Nodemailer · Helmet · Swagger UI · Jest · Docker

---

## 🚀 Getting Started

### Quick start with Docker

```bash
git clone https://github.com/aymenebk/coach-booking-api.git
cd coach-booking-api
docker compose up --build
```

API on http://localhost:3000, docs on http://localhost:3000/api-docs. A local MongoDB runs in Docker; Stripe and e-mails need real keys (see below).

### Prerequisites (without Docker)
- Node.js (v24)
- MongoDB Atlas account
- Stripe account (test mode)
- Mailtrap account

### Setup

```bash
git clone https://github.com/aymenebk/coach-booking-api.git
cd coach-booking-api
npm install
```

Copy `config.env.example` to `config.env` and fill it in:

```dotenv
NODE_ENV=development
PORT=3000

DATABASE=mongodb+srv://<username>:<PASSWORD>@cluster0.xxxxx.mongodb.net/bookit?retryWrites=true&w=majority
DATABASE_PASSWORD=your_mongodb_password

JWT_SECRET=your-long-random-secret
JWT_EXPIRES_IN=90d

EMAIL_HOST=sandbox.smtp.mailtrap.io
EMAIL_PORT=2525
EMAIL_USERNAME=your_mailtrap_username
EMAIL_PASSWORD=your_mailtrap_password

STRIPE_SECRET_KEY=sk_test_xxxxxxxxxxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxx
```

Run the server:
```bash
npm start
```

To test Stripe payments locally:
```bash
stripe login
stripe listen --forward-to localhost:3000/webhook-checkout
```

---

## 📚 API Endpoints

Base URL: `/api/v1` · Full interactive documentation: **`/api-docs`** (Swagger UI, from [`docs/openapi.json`](docs/openapi.json))

**Auth**
- `POST /users/signup` — Register
- `POST /users/login` — Log in
- `GET /users/me` — Current user profile

**Services**
- `GET /services` — List (supports `?price[gte]=30`, `?sort=-price`, `?limit=10&page=2`)
- `GET /services/:id` — Detail
- `POST /services` — Create (coach only)
- `PATCH /services/:id` / `DELETE /services/:id` — Update/delete (owner only)

**Availabilities**
- `GET /availabilities` — List (filter with `?coach=<id>`)
- `POST /availabilities` — Create (coach only)
- `PATCH /availabilities/:id` / `DELETE /availabilities/:id` — Owner only

**Bookings**
- `POST /bookings` — Book a slot directly
- `POST /bookings/checkout-session` — Create a Stripe payment session (the booking is created by the webhook)
- `GET /bookings/my-bookings` — My bookings
- `PATCH /bookings/:id/cancel` — Cancel (must be >24h before start)

**Reviews**
- `GET /reviews/service/:serviceId` — Reviews for a service
- `POST /reviews` — Leave a review (after a completed booking)
- `DELETE /reviews/:id` — Delete (owner/admin)

---

## 🗂️ Data Models

```
User          → name, email, password, role
Service       → name, price, duration, category, coach (ref User)
Availability  → coach (ref User), startTime, endTime, status
Booking       → user, service, availability, status, price
Review        → review, rating, user, service
```

---

## 🏗️ Project Structure

```
controllers/   # Business logic
models/        # Mongoose schemas
routes/        # Endpoint definitions
utils/         # AppError, catchAsync, APIFeatures, Email
docs/          # OpenAPI specification
tests/         # Jest + Supertest integration tests
app.js         # Express config
server.js      # Entry point (DB connection, server start)
```

---

## 🔒 Security

Passwords hashed with bcrypt · JWT authentication · Helmet security headers · Rate limiting · NoSQL injection sanitization · Verified Stripe webhook signatures

---

## 🧪 Testing

```bash
npm test
```

Integration tests start an in-memory MongoDB (no setup needed) and cover auth, roles, services, slots, bookings and reviews, including:
- simultaneous booking requests on one slot (only one wins),
- a client cannot sign up as admin,
- cancelling twice cannot free a slot someone else booked,
- a coach cannot reassign a service or fake its ratings.

GitHub Actions runs the tests and builds the Docker image on every push.

---

## ☁️ Deploy (free)

`render.yaml` deploys the API on [Render](https://render.com) (free plan) with MongoDB Atlas (free M0 cluster): *New → Blueprint*, pick this repository, then fill in `DATABASE`, `DATABASE_PASSWORD` and the Stripe keys.

---

