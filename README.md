# 🏋️ BookIt API

A REST API for a fitness coaching booking platform. Coaches list their services and available time slots, clients book and pay online.

Built to practice Node.js / Express / MongoDB (MVC architecture, JWT auth, centralized error handling, online payments).

---

## ✨ Features

- 🔐 **Auth** — Signup, login, JWT, role-based access (client / coach / admin)
- 🏋️ **Services** — CRUD for coaching services, with filtering, sorting and pagination
- 📅 **Availabilities** — Coaches manage their open time slots
- 📖 **Bookings** — Book a slot with automatic conflict prevention
- 💳 **Payments** — Secure online payment via Stripe (Checkout + webhook)
- ⭐ **Reviews** — Ratings and comments, with automatic average calculation
- 📧 **Emails** — Automated notifications (welcome, booking confirmation)
- 🛡️ **Security** — Helmet, rate limiting, input sanitization

---

## 🛠️ Tech Stack

Node.js · Express 5 · MongoDB Atlas + Mongoose · JWT + bcrypt · Stripe · Nodemailer · Helmet

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- MongoDB Atlas account
- Stripe account (test mode)
- Mailtrap account

### Setup

```bash
git clone https://github.com/your-username/coach-booking-api.git
cd coach-booking-api
npm install
```

Create a `config.env` file at the root:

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

Base URL: `/api/v1`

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
- `POST /bookings/checkout-session` — Create a Stripe payment session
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
app.js         # Express config
server.js      # Entry point (DB connection, server start)
```

---

## 🔒 Security

Passwords hashed with bcrypt · JWT authentication · Helmet security headers · Rate limiting · NoSQL injection sanitization · Verified Stripe webhook signatures

---

## 🧪 Testing

A Postman collection with automated tests is included: `BookIt-API.postman_collection.json`

---

