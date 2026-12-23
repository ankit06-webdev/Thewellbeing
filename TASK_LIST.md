# The Wellbeing — Project Task List & Roadmap

> Last updated: 2026-12-23
> Stack: React + Vite + Tailwind CSS + Framer Motion | Node.js + Express + MongoDB | Firebase Auth | Razorpay | Google Calendar API

---

## Completed

### Backend (`server/`)
- [x] MongoDB models: `User.js`, `ServiceCategory.js`, `Booking.js`, `ClinicSettings.js`, `Post.js`
- [x] Firebase Admin Auth middleware (`verifyToken.js`, `requireAdmin.js`) & `POST /auth/login`
- [x] Service Categories API (`categoryRoutes.js`, `categoryController.js`):
  - [x] Public `GET /categories` (active only)
  - [x] Admin `GET /categories/admin/all` (active + inactive)
  - [x] Admin `POST /categories`, `PUT /categories/:id` (whitelisted fields + non-negative price check), `DELETE /categories/:id` (soft deactivate)
  - [x] Free consultation (`priceINR: 0`) validation support
- [x] Bookings API (`bookingRoutes.js`, `bookingController.js`):
  - [x] `GET /bookings/available-slots`, `POST /bookings/initiate` (10-min slot hold), `GET /bookings/my-bookings`
  - [x] Admin `GET /bookings/admin/all`, `PATCH /bookings/admin/:id/notes` (`adminPrivateNotes`)
  - [x] Admin `PATCH /bookings/admin/:id/details` (`googleMeetLink` + `bookingStatus` update with URL validation)
  - [x] Strict IST (`Asia/Kolkata` / `+05:30`) date & weekday parsing (`getTodayIST`, `getDayOfWeekIST`, `blockedDates` IST comparison, format check before past-date comparison)
- [x] Payments & Webhooks (`paymentRoutes.js`, `paymentController.js`):
  - [x] Razorpay order creation & `POST /payment/verify`
  - [x] `express.json({ verify })` raw body capture in `server.js` for `/api/v1/payment/webhook`
  - [x] HMAC webhook signature verification against `req.rawBody` with missing-secret & payload guards
  - [x] Idempotent `confirmBookingPayment` across verify + webhook
- [x] Automatic Google Meet Integration (`services/googleCalendarService.js`):
  - [x] OAuth2 Google Calendar event creation (`hangoutsMeet`) on online booking confirmation with graceful fallback if `.env` keys are missing
  - [x] Auto-saves `googleMeetLink` and `googleCalendarEventId` on `Booking`
- [x] Email & Cron Reminders (`services/emailService.js`, `jobs/reminderJob.js`):
  - [x] Confirmation email, 24-hour reminder, and 1-hour reminder via Nodemailer
  - [x] Automatically embeds the `Join Google Meet` button when `googleMeetLink` is present
- [x] Clinic Settings API (`clinicSettingRoutes.js`, `clinicSettingsController.js`) & Blog Posts API (`postRoutes.js`, `postController.js`)

### Frontend (`client/`)
- [x] Design system (`alabaster`, `sand`, `sage`, `ink`, `terracotta`, `Fraunces` + `Inter`) & marquee animation in `src/index.css`
- [x] Valid favicon copied to `client/public/favicon.jpg` (146 kB `logo.jpg`, replacing broken `/client/src/assets/file.svg`) & wired in `index.html` with `apple-touch-icon`
- [x] Axios Firebase Bearer-token interceptor (`src/services/api.js`)
- [x] `AuthContext.jsx` sync fix (`res.data?.user || res.data?.data || res.data`) + `syncDbUser` helper
- [x] `ProtectedRoute.jsx` (client + `adminOnly` guards)
- [x] `ScrollToTop.jsx` (resets scroll on route changes & supports `#hash` links)
- [x] Smart scroll-up reveal `Navbar.jsx` (SPA `<NavLink>` for Home, Services, Journal, Client Portal, Admin CMS — zero full-page reloads)
- [x] `Footer.jsx` (includes Services, Privacy Policy, Terms & Refund Policy, and Tele-MANAS 14416 helpline)
- [x] `Journey3D.jsx` (5-scene photorealistic scroll-driven intro with 3D depth zoom, mouse tilt, interactive `thewellbeing.clinic` card on Scene 3, responsive non-overlapping thought/speech bubbles, clickable scene stepper)
- [x] `Home.jsx` (Journey3D intro first, Hero, benefit marquee, live `/categories` with `durationMinutes`, interactive Approach & Spaces accordion, Therapist bio card, live Clinic Location, FAQ accordion, closing CTA, back-to-top)
- [x] `Services.jsx` (`/services` dedicated page with Online/In-Clinic filter, search, live pricing, and 3-step booking summary)
- [x] `Login.jsx` (Google Sign-In, Email/Password Sign-In & Sign-Up with `displayName` sync, Forgot Password, redirect back to `location.state?.from || '/portal'`)
- [x] `BookSession.jsx` (`/book` 4-step wizard: service/mode selection, live IST slot picker, dynamic `customQuestionnaire`, guest draft persistence via `sessionStorage`, 10-min countdown hold, Razorpay checkout, confirmation receipt)
- [x] `ClientPortal.jsx` (`/portal`: IST-aware Upcoming / Pending Payment / Past & Receipts tabs, live `Join Google Meet` button, clinic address + Maps link, expandable receipt + intake note + copyable ref ID, 24h reschedule mailto draft)
- [x] `AdminDashboard.jsx` (`/admin` modular tab shell):
  - [x] Tab 1: `AdminBookingsTab.jsx` (live Revenue/Confirmed/Completed/Format KPIs, filters, status & Google Meet link updates, private clinical notes)
  - [x] Tab 2: `AdminServicesTab.jsx` (full CRUD, auto-slug, `priceINR: 0` support, allowed modes, dynamic intake questionnaire builder, soft deactivate/reactivate)
  - [x] Tab 3: `AdminClinicSettingsTab.jsx` (address, Maps URL, weekly `HH:MM` slots with copy-to-open-days & validation, blocked dates)
  - [x] Tab 4: `AdminJournalTab.jsx` (full posts CMS, auto-slug, 250-char excerpt counter, suggested tags, draft/publish toggle, inline delete confirm)
- [x] Legal & Utility Pages: `PrivacyPolicy.jsx` (`/privacy-policy`), `Terms.jsx` (`/terms` with cancellation/refund policy & Tele-MANAS notice), `NotFound.jsx` (`*` catch-all route in `App.jsx`)
- [x] Cohesive brand & editorial image assets in `client/src/assets/`

---

## Remaining — Priority Order

### P1 — Remaining Public Journal Pages
- [ ] **`Blog.jsx`** (`/blog` — replace `ComingSoon` in `App.jsx`)
  - Public published posts grid (`GET /posts`), search bar, and `categoryTag` filters
- [ ] **`BlogDetail.jsx`** (`/blog/:slug` — replace `ComingSoon` in `App.jsx`)
  - Clean editorial reading view (`GET /posts/:slug`), cover image, date, back link, and CTA to `/book`

### P2 — Backend Hardening & UX Polish
- [ ] **Reschedule / Cancel / Refund API:** Add dedicated endpoints for admins/clients to reschedule or cancel bookings cleanly (and optionally trigger Razorpay refunds) instead of relying solely on `mailto:`
- [ ] **Lock CORS in `server/server.js`:** Restrict `app.use(cors())` to `process.env.CLIENT_URL` in production
- [ ] **Health Check & Error Middleware:** Add `GET /api/v1/health` and a centralized Express error handler in `server/server.js`
- [ ] **Email HTML Safety & Offline Address (`server/services/emailService.js`):** HTML-escape user/category strings in email templates and include clinic address + Google Maps link for `offline` bookings
- [ ] **`ProtectedRoute.jsx` Return Path:** Pass `state={{ from: location }}` on redirect to `/login` so logged-out users return to their intended protected route
- [ ] **Dynamic Page Titles:** Set `document.title` per route/page (currently `<Home title="..." />` ignores the prop)
- [ ] **Route Code-Splitting:** Use `React.lazy` for heavy routes (`AdminDashboard`, `BookSession`, etc.) to remove Vite's `500 kB+` chunk size warning
- [ ] **Fix minor comment drift:** Update timeout comment in `client/src/services/api.js` (currently says 5s while configured for 15000ms)

### P3 — Pre-Launch Content, Config & Cleanup
- [ ] Replace therapist placeholders in `client/src/pages/Home.jsx` (`[Therapist Full Name]`, `[Clinical Psychologist · RCI Reg.]`, `[English · Hindi]`, bio, real portrait headshot)
- [ ] Replace `[clinic-email@example.com]` in `client/src/pages/PrivacyPolicy.jsx`
- [ ] Enable **Email/Password** provider in Firebase Console (Authentication → Sign-in method)
- [ ] Add Google Calendar OAuth2 credentials to `server/.env` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GOOGLE_CALENDAR_ID`)
- [ ] Add `RAZORPAY_WEBHOOK_SECRET` and configure live Razorpay webhook URL pointing to `/api/v1/payment/webhook`
- [ ] Initialize real Clinic Settings (address, `HH:MM` weekly slots) & active Service Categories via Admin Dashboard
- [ ] Add `.env.example` templates for both `client/` and `server/`
- [ ] Cleanup unused dependencies & assets:
  - Uninstall unused `three`, `@react-three/fiber`, `@react-three/drei` from `client/package.json`
  - Remove unused `client/src/assets/story-scene-3.jpg` and heavy `client/src/assets/file.svg` (1.33 MB) if no longer needed
- [ ] Add deployment config (e.g., `vercel.json` / `_redirects` SPA rewrite for React Router)
- [ ] Run end-to-end manual QA across Booking (guest draft, `409 Conflict`, dismissed modal, expired hold, free consultation), Client Portal, Admin tabs, Email reminders, and Mobile responsiveness
