# DentPro - Dental Practice Management PWA

A full-stack dental solo-practice management application built for Romanian clinics. PWA installable on desktop and mobile. Deployed on Netlify with serverless functions.

## Architecture

```
/apps
  /web          → React PWA (Vite + TypeScript)
  /api          → Netlify Functions (serverless API)
/packages
  /shared       → Shared types, validation, availability logic
```

## Features

### Dentist Dashboard (authenticated)
- **Calendar** - Day/Week view with appointment status management
- **Requests Inbox** - Approve/reject booking requests with time adjustment
- **Patients** - Search, create, manage patient records
- **Procedures** - CRUD + CSV import (drag & drop) with upsert logic
- **Settings** - Working hours editor, buffer time, price visibility, push notifications

### Public Booking (`/book/:slug`)
- Step-by-step booking wizard: Procedure → Date → Time → Patient Info
- Real-time availability based on working hours and existing appointments
- No patient account required
- Email confirmation on request submission and approval

### Notifications & Reminders
- Web Push notifications for dentist (PWA)
- Email reminders for patients (day before at 12:00 Bucharest time)
- Netlify Scheduled Functions for daily reminder processing
- Idempotent reminder tracking

### PWA
- Installable on mobile and desktop
- Service worker with offline caching strategy
- Network-first for API calls, cache-first for static assets
- Push notification support via Web Push / VAPID

## Tech Stack

- **Frontend**: React 18, React Router, Vite, TypeScript, vite-plugin-pwa
- **Backend**: Netlify Functions (Node.js), PostgreSQL
- **Database**: Neon/Supabase Postgres with raw SQL migrations
- **Auth**: JWT (bcryptjs + jsonwebtoken)
- **Email**: Resend / Postmark / Mailgun (abstracted, auto-detected)
- **Push**: web-push with VAPID keys
- **Storage**: Supabase Storage / local filesystem (dev)

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL database (Neon or Supabase recommended)
- Netlify CLI: `npm install -g netlify-cli`

### Setup

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env
# Edit .env with your database URL, JWT secret, etc.

# Build shared package
npm run build:shared

# Run migrations
npm run build:api
DATABASE_URL=your_connection_string node apps/api/dist/lib/migrate.js

# Seed demo data
DATABASE_URL=your_connection_string node apps/api/dist/lib/seed.js

# Start development
netlify dev
```

### Demo Credentials (after seeding)
- **Email**: `demo@dentpro.ro`
- **Password**: `password123`
- **Public booking**: `http://localhost:8888/book/dr-popescu`

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | Secret key for JWT signing |
| `RESEND_API_KEY` | No* | Resend email API key |
| `POSTMARK_API_KEY` | No* | Postmark email API key |
| `MAILGUN_API_KEY` | No* | Mailgun email API key |
| `MAILGUN_DOMAIN` | No | Mailgun domain |
| `EMAIL_FROM` | No | From address for emails |
| `VAPID_PUBLIC_KEY` | No | Web Push VAPID public key |
| `VAPID_PRIVATE_KEY` | No | Web Push VAPID private key |
| `VAPID_EMAIL` | No | VAPID contact email |
| `SUPABASE_URL` | No | Supabase project URL |
| `SUPABASE_SERVICE_KEY` | No | Supabase service role key |

*If no email provider key is set, emails are logged to console (dev mode).

### Generate VAPID Keys
```bash
npx web-push generate-vapid-keys
```

## Deploy to Netlify

### Via Netlify CLI
```bash
netlify init
netlify deploy --prod
```

### Via Git Integration
1. Connect your repo to Netlify
2. Build command: `npm run build`
3. Publish directory: `apps/web/dist`
4. Functions directory: `apps/api/dist/functions`
5. Set all environment variables in Netlify dashboard

### Scheduled Functions
Add to `netlify.toml` for production:
```toml
[functions."reminders"]
  schedule = "0 10 * * *"
```
This runs at 10:00 UTC = 12:00 EET / 13:00 EEST (Bucharest noon).

## Testing

```bash
npm test
```

Tests cover:
- Availability slot generation
- Overlap detection with buffer
- CSV parsing (comma & semicolon)
- CSV row validation (name, duration, price bounds)
- Booking request validation
- Reminder date computation (DST-safe for Europe/Bucharest)

## CSV Import Format

```csv
name,duration_minutes,price_ron
Consultație,30,150
Detartraj,45,250
Plombare compozit,60,350
```

- Headers required (case-insensitive)
- Accepts comma (`,`) or semicolon (`;`) delimiter
- Upserts by dentist + procedure name (case-insensitive)
- Validates: name ≤120 chars, duration 5-480 min, price 0-100000 RON

## Data Model

- **dentists** - Clinic accounts with working hours, settings
- **dentist_push_subscriptions** - Web Push endpoints per dentist
- **patients** - Patient records scoped to dentist
- **procedures** - Dental procedures with pricing
- **appointment_requests** - PENDING → APPROVED / REJECTED
- **appointments** - SCHEDULED → COMPLETED / CANCELLED / NO_SHOW
- **attachments** - File references stored in object storage
- **reminders** - Idempotent tracking for sent notifications
