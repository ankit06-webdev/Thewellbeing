# The Wellbeing — Mental Health Clinic Platform

A full-stack MERN web application for booking **1-on-1 confidential therapy sessions** — both **Online (via Google Meet)** and **In-Clinic**. Built with a calm, warm, first-time-friendly user experience, automated calendar/Meet scheduling, Razorpay payments, email reminders, a client portal, a wellbeing journal, and a full admin console.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Local Setup Guide](#local-setup-guide)
- [External Service Configuration](#external-service-configuration)
- [Available Scripts](#available-scripts)
- [API Overview](#api-overview)
- [Deployment Notes](#deployment-notes)
- [Theme Customization](#theme-customization)
- [Important Notes](#important-notes)

---

## Features

### Public Experience
- **Scroll-Driven Story Intro (`Journey3D`):** 5-scene photorealistic parallax narrative leading gently into the clinic homepage.
- **Home & Services (`/`, `/services`):** Live service categories fetched from MongoDB, duration and fee display (`priceINR > 0`), Online/In-Clinic filters, search, Approach & Spaces accordion, clinic location card, and FAQ accordion.
- **Wellbeing Journal (`/blog`, `/blog/:slug`):** Featured latest article, category tag filters, search bar, XSS-safe Markdown-lite article reader, read-time estimate, share/copy-link button, and related articles.
- **Legal & Safety Pages (`/privacy-policy`, `/terms`):** Confidentiality policy, 24-hour reschedule/cancellation & refund policy, and Tele-MANAS crisis helpline info (`14416`).

### Booking & Client Portal
- **4-Step Booking Wizard (`/book`):** Service & mode selection → live IST (`Asia/Kolkata`) slot picker → dynamic per-service intake questionnaire → review, guest draft persistence (`sessionStorage`), 10-minute slot lock countdown, Razorpay checkout, and confirmation receipt.
- **Authentication (`/login`):** Firebase Google Sign-In, Email/Password Sign-In & Sign-Up, Forgot Password, and automatic return redirects via `ProtectedRoute`.
- **Client Portal (`/portal`):** IST-aware *Upcoming*, *Pending Payment*, and *Past & Receipts* tabs, clickable **Join Google Meet** button, clinic address + Google Maps link, expandable receipts with copyable reference IDs, and intake summary.

### Admin Console (`/admin`)
- **Bookings Tab:** Compact KPI strip (*Revenue*, *Confirmed*, *Completed*, *Online / Clinic*), `All / Today / Upcoming` segmented filters, dense paginated table (`10/page`), direct **Meet** quick link, and a right slide-over drawer for booking status, Meet link editing, contact/payment details, intake responses, and private clinical notes (never exposed to clients).
- **Services Tab:** Full CRUD for paid-only service categories (`priceINR > 0`), auto-slug, allowed modes (`online` / `offline`), dynamic intake questionnaire builder, soft deactivate/reactivate, and scroll-locked modal popup.
- **Clinic Settings Tab:** Compact Cal.com-style layout with *Weekly Hours* (7-day selector, strict 2-digit `HH:MM` IST slots, *Copy to all open days*), *Clinic Address* (+ Google Maps preview), and *Blocked Dates*.
- **Journal Tab:** Full article CMS with auto-slug, category tags, cover preview, 250-char excerpt counter, Draft/Publish toggle, and inline delete confirmation.

### Automation & Security
- **Automatic Google Calendar & Meet Integration:** Online bookings create a Google Calendar event with an auto-generated **Google Meet** link; in-clinic bookings create a calendar event with the clinic location.
- **Email Confirmations & Cron Reminders:** HTML-escaped Nodemailer templates send booking confirmation, 24-hour reminders, and 1-hour reminders (via `node-cron` every 15 minutes) to **both** the client and `ADMIN_EMAIL`.
- **Payment Security:** Razorpay signature verification, raw-body HMAC webhook verification (`/api/v1/payment/webhook`), and idempotent confirmation handling.
- **API Hardening:** Environment-based CORS allowlist, Firebase Admin token verification + admin role guard, `GET /api/v1/health`, JSON 404 handler, and centralized Express error middleware.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, React Router 7, Framer Motion, Lucide React, Axios |
| **Backend** | Node.js (ES Modules), Express 5, Mongoose 9, MongoDB |
| **Auth** | Firebase Authentication (Google & Email/Password) + Firebase Admin SDK |
| **Payments** | Razorpay (Checkout + Webhooks) |
| **Integrations** | Google Calendar API v3 (`googleapis`, auto Google Meet), Nodemailer (SMTP), `node-cron` |

---

## Project Structure

```text
thewellbeing/
├── client/                         # React + Vite frontend
│   ├── public/
│   │   ├── favicon.jpg
│   │   └── _redirects              # SPA rewrite rule for Netlify / Cloudflare Pages
│   ├── src/
│   │   ├── assets/                 # Local brand logo & editorial photos
│   │   ├── components/
│   │   │   ├── admin/              # AdminBookingsTab, AdminServicesTab, AdminClinicSettingsTab, AdminJournalTab, AdminSkeleton
│   │   │   ├── Footer.jsx
│   │   │   ├── Journey3D.jsx       # 5-scene scroll-driven intro
│   │   │   ├── Navbar.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   ├── RouteTitleManager.jsx
│   │   │   └── ScrollToTop.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx     # Firebase auth sync, role state & global toast
│   │   ├── pages/                  # Home, Services, BookSession, ClientPortal, AdminDashboard, Blog, BlogDetail, Login, Legal, NotFound
│   │   ├── services/
│   │   │   └── api.js              # Axios instance with Firebase Bearer token interceptor
│   │   ├── App.jsx                 # Route definitions with React.lazy code-splitting
│   │   └── index.css               # Tailwind v4 @theme tokens, gradients & animations
│   ├── .env.example
│   ├── package.json
│   └── vercel.json                 # SPA rewrite rule for Vercel
├── server/                         # Node.js + Express backend
│   ├── config/                     # MongoDB & Razorpay configs
│   ├── controllers/                # Route business logic
│   ├── jobs/
│   │   └── reminderJob.js          # 15-min cron job for 24h & 1h reminders
│   ├── middlewares/                # verifyToken & requireAdmin
│   ├── models/                     # User, ServiceCategory, Booking, ClinicSettings, Post
│   ├── routes/                     # Auth, Categories, ClinicSettings, Bookings, Payment, Posts
│   ├── services/
│   │   ├── emailService.js         # HTML-safe client & admin email templates
│   │   └── googleCalendarService.js# OAuth2 Calendar & Google Meet event creator
│   ├── .env.example
│   ├── package.json
│   └── server.js                   # Entry point (CORS, rawBody webhook capture, health, error handler)
├── README.md
└── TASK_LIST.md                    # Development progress & launch checklist
```

---

## Prerequisites

- **Node.js** v18+ and **npm**
- **MongoDB** Atlas cluster (or local MongoDB instance)
- **Firebase** project (Authentication enabled for Google & Email/Password)
- **Razorpay** account (Test mode keys for local development)
- **Gmail** account with a 16-character App Password (for Nodemailer)
- *(Optional for local dev, recommended for production)* **Google Cloud** OAuth2 credentials for automatic Calendar events & Google Meet links

---

## Local Setup Guide

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd thewellbeing
```

### 2. Configure & start the Backend (`server/`)

```bash
cd server
npm install
```

Create a `.env` file by copying the template:

```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Fill in the required values in `server/.env` (see [server/.env.example](./server/.env.example)):

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/thewellbeing
ADMIN_EMAIL=admin@yourdomain.com

PROJECT_ID=your-firebase-project-id
CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-firebase-project-id.iam.gserviceaccount.com
PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_PRIVATE_KEY_HERE\n-----END PRIVATE KEY-----\n"

RAZORPAY_API_KEY=rzp_test_xxxxxxxxxxxx
RAZORPAY_API_SECRET=your_razorpay_api_secret
RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret

EMAIL_USER=your-clinic-email@gmail.com
EMAIL_PASS=your_16_char_gmail_app_password

GOOGLE_CLIENT_ID=your_google_oauth_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret
GOOGLE_REDIRECT_URI=https://developers.google.com/oauthplayground
GOOGLE_REFRESH_TOKEN=your_google_oauth_refresh_token
GOOGLE_CALENDAR_ID=primary
```

Start the backend dev server:

```bash
npm run dev
```

Verify the backend health endpoint in your browser:

```text
http://localhost:5000/api/v1/health
```

Expected response when MongoDB is connected:

```json
{
  "success": true,
  "status": "ok",
  "database": "connected",
  "uptimeSeconds": 12,
  "timestamp": "..."
}
```

### 3. Configure & start the Frontend (`client/`)

Open a new terminal window:

```bash
cd client
npm install
```

Create `client/.env` from the template:

```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Fill in your API URL and Firebase Web App keys (see [client/.env.example](./client/.env.example)):

```env
VITE_API_URL=http://localhost:5000/api/v1

VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_firebase_app_id
VITE_FIREBASE_MEASUREMENT_ID=your_measurement_id
```

Start the frontend dev server:

```bash
npm run dev
```

Open **`http://localhost:5173`** in your browser.

### 4. First-Time Clinic Initialization

1. Sign in with the exact email configured in `server/.env` → `ADMIN_EMAIL` (your user record is assigned `role: "admin"`).
2. Navigate to **`/admin`**.
3. Open **Clinic Settings** → configure your **Clinic Address**, **Weekly Hours** (strict 2-digit `HH:MM` IST slots, e.g., `09:00` – `09:50`), and click **Save Settings**.
4. Open **Services** → create at least one active paid service category (`priceINR > 0`).
5. *(Optional)* Open **Journal** → create and publish articles to populate `/blog`.

---

## External Service Configuration

- **Firebase Authentication:** In Firebase Console → *Authentication → Sign-in method*, enable **Google** and **Email/Password**. (No Realtime Database or Firestore is required — application data lives in MongoDB.)
- **Google Calendar & Meet (OAuth2):**
  1. Enable **Google Calendar API** in Google Cloud Console.
  2. Ensure OAuth Consent Screen (*Google Auth Platform → Audience*) is **In production** (otherwise refresh tokens expire after 7 days in *Testing* mode).
  3. Create a separate **Web application** OAuth client (do not modify the auto-created Firebase Web client) with redirect URI `https://developers.google.com/oauthplayground`.
  4. Use [OAuth Playground](https://developers.google.com/oauthplayground/) with your own credentials and scope `https://www.googleapis.com/auth/calendar.events` to generate `GOOGLE_REFRESH_TOKEN`.
  5. Use `GOOGLE_CALENDAR_ID=primary` for the clinic Gmail's main calendar.
- **Razorpay Webhook:** In Razorpay Dashboard → *Webhooks*, configure `https://<your-backend-domain>/api/v1/payment/webhook` with the **`payment.captured`** event and copy the secret to `RAZORPAY_WEBHOOK_SECRET`.

---

## Available Scripts

### Backend (`server/`)
| Command | Description |
| --- | --- |
| `npm run dev` | Start Express server with `nodemon` |
| `node server.js` | Start Express server for production |

### Frontend (`client/`)
| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server (`localhost:5173`) |
| `npm run build` | Build production bundle into `client/dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint across `client/` |

---

## API Overview

Base URL: `/api/v1`

| Group | Endpoints | Auth |
| --- | --- | --- |
| **Health** | `GET /health` | Public |
| **Auth** | `POST /auth/login` | Firebase Token |
| **Categories** | `GET /categories` | Public |
| | `GET /categories/admin/all`, `POST /categories`, `PUT /categories/:id`, `DELETE /categories/:id` | Admin |
| **Clinic Settings** | `GET /clinic-settings` | Public |
| | `PUT /clinic-settings` | Admin |
| **Bookings** | `GET /bookings/available-slots?date=YYYY-MM-DD` | Public |
| | `POST /bookings/initiate`, `GET /bookings/my-bookings` | Firebase Token |
| | `GET /bookings/admin/all`, `PATCH /bookings/admin/:id/notes`, `PATCH /bookings/admin/:id/details` | Admin |
| **Payments** | `POST /payment/verify` | Firebase Token |
| | `POST /payment/webhook` | Razorpay HMAC |
| **Journal Posts** | `GET /posts`, `GET /posts/:slug` | Public |
| | `GET /posts/admin/all`, `POST /posts`, `PUT /posts/:id`, `DELETE /posts/:id` | Admin |

---

## Deployment Notes

- **Frontend (`client/`):** Ready for **Firebase Hosting**, **Vercel** (`client/vercel.json`), or **Netlify / Cloudflare Pages** (`client/public/_redirects`).
  - Set `VITE_API_URL=https://<your-backend-domain>/api/v1` (no trailing slash) and all `VITE_FIREBASE_*` keys.
  - Add your live frontend domain to **Firebase Console → Authentication → Settings → Authorized domains**.
  - For Firebase Hosting: run `npm run build` inside `client/`, configure `firebase init hosting` with public directory `dist` and single-page app rewrite enabled, then run `firebase deploy`.
- **Backend (`server/`):** Deploy to **Render**, **Railway**, or a VPS with start command **`node server.js`**.
  - Set `NODE_ENV=production` and `CLIENT_URL=https://<your-frontend-domain>` (comma-separated if supporting multiple domains, no trailing slashes).
  - Never commit `.env` files to Git.

---

## Theme Customization

The active **Premium White & Light Gold** palette and reusable gold gradients live in [`client/src/index.css`](./client/src/index.css). The previous **Alabaster & Sage** palette is preserved right above it in comments so you can switch back anytime by toggling the `@theme` comment blocks.

---

## Important Notes

- **Time Zone & Slot Format:** All clinic schedules, availability checks, reminders, and calendar events operate in **IST (`Asia/Kolkata` / `+05:30`)** with strict 2-digit **`HH:MM`** 24-hour slot formatting (e.g., `"09:00"`, not `"9:00"`).
- **Paid Services Only:** Service categories enforce `priceINR > 0` at both schema and API levels.
- **Crisis Support:** If you or someone you know is in immediate distress, contact local emergency services or **Tele-MANAS** (24/7 Helpline in India: **`14416`**).
- **Roadmap:** See [`TASK_LIST.md`](./TASK_LIST.md) for completed milestones and upcoming post-launch items (such as the Reschedule / Cancel / Refund API).
