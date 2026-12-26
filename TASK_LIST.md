# The Wellbeing — Project Task List & Roadmap

> Last updated: 2026-12-24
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
  - [x] Paid-only validation enforced (`priceINR > 0`; free/₹0 services disallowed)
- [x] Bookings API (`bookingRoutes.js`, `bookingController.js`):
  - [x] `GET /bookings/available-slots`, `POST /bookings/initiate` (10-min slot hold + strict `HH:MM` slot validation + paid-only `priceINR > 0` check), `GET /bookings/my-bookings`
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
- [x] Clinic Settings API (`clinicSettingRoutes.js`, `clinicSettingsController.js` — hardened with field whitelist, `HH:MM` strict 2-digit validation, `endTime > startTime`, duplicate slot/day checks, URL check & midday-IST `blockedDates` normalization) & Blog Posts API (`postRoutes.js`, `postController.js`)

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
  - [x] Tab 2: `AdminServicesTab.jsx` (full CRUD, auto-slug, paid-only `priceINR > 0` validation, allowed modes, dynamic intake questionnaire builder, soft deactivate/reactivate)
  - [x] Tab 3: `AdminClinicSettingsTab.jsx` (address, Maps URL, weekly `HH:MM` slots with copy-to-open-days & validation, blocked dates)
  - [x] Tab 4: `AdminJournalTab.jsx` (full posts CMS, auto-slug, 250-char excerpt counter, suggested tags, draft/publish toggle, inline delete confirm)
- [x] `Legal & Utility Pages`: `PrivacyPolicy.jsx` (`/privacy-policy`), `Terms.jsx` (`/terms` with cancellation/refund policy & Tele-MANAS notice), `NotFound.jsx` (`*` catch-all route in `App.jsx`)
- [x] `Public Journal Pages`: `Blog.jsx` (`/blog` with featured latest post, search, category tag filters, empty/error states) & `BlogDetail.jsx` (`/blog/:slug` with XSS-safe Markdown-lite reader, read time, share/copy link, related articles & CTA)
- [x] **Premium White & Light Gold** theme active in `client/src/index.css` (previous Alabaster & Sage palette commented cleanly above for instant revert) + reusable gold gradients (`Velvet Satin Gold` footer)
- [x] Cohesive brand & editorial image assets in `client/src/assets/`

---

## Remaining — Priority Order

### P1 — Remaining Public Journal Pages (Completed!)
- [x] **`Blog.jsx`** (`/blog` — wired in `App.jsx`)
- [x] **`BlogDetail.jsx`** (`/blog/:slug` — wired in `App.jsx`)

### P2 — Backend Hardening & UX Polish
- [x] **Admin Booking Notifications & Direct Meet Link:**
  - [x] Sends new booking confirmation + 24h/1h reminder emails to `process.env.ADMIN_EMAIL` in `server/services/emailService.js` (with client contact details, Meet link / clinic address, Admin Console button, and privacy note keeping intake notes behind auth)
  - [x] Creates Google Calendar events for `offline` (in-clinic) bookings too (with clinic `location`, without `conferenceData`/Meet link) so the full clinic schedule lives in Google Calendar
  - [x] Added a clickable **`Join Google Meet`** button inside `client/src/components/admin/AdminBookingsTab.jsx` (`ClientPortal.jsx` already has one)
  - [x] Added **`All` / `Today` / `Upcoming`** quick IST schedule filter pills (sorted chronologically) in `AdminBookingsTab.jsx`
- [ ] **Reschedule / Cancel / Refund API *(Deferred until post-deployment)*:** Add dedicated endpoints for admins/clients to reschedule or cancel bookings cleanly (and optionally trigger Razorpay refunds) instead of relying solely on `mailto:`
- [x] **Lock CORS in `server/server.js`:** Restricted `cors()` to `process.env.CLIENT_URL` (supports comma-separated origins + local Vite `localhost:5173` in non-production) while allowing non-browser webhook requests
- [x] **Health Check & Error Middleware:** Added `GET /api/v1/health` (MongoDB state + uptime + 200/503), `/api` JSON 404 handler, and centralized Express error middleware in `server/server.js`
- [x] **Email HTML Safety & Offline Address (`server/services/emailService.js`):** HTML-escaped all user/category/address strings, sanitized `http(s)://` links, added `IST` label, matched White & Gold email theme, and auto-included clinic address + Google Maps button for `offline` bookings
- [x] **`ProtectedRoute.jsx` Return Path:** Passes `state={{ from: location }}` on redirect to `/login` so logged-out users return to their intended protected route
- [x] **Dynamic Page Titles:** Centralized `RouteTitleManager.jsx` sets `document.title` for every static route & 404 while `BlogDetail.jsx` overrides with exact article titles
- [x] **Route Code-Splitting:** Converted secondary routes (`Services`, `Login`, `BookSession`, `ClientPortal`, `AdminDashboard`, `Blog`, `BlogDetail`, `PrivacyPolicy`, `Terms`, `NotFound`) to `React.lazy` + `<Suspense>` in `App.jsx`
- [x] **Fix minor comment drift:** Verified `client/src/services/api.js` already has no stale timeout comment (`timeout: 15000`)

### P3 — Pre-Launch Content, Config & Cleanup
- [ ] Replace therapist placeholders in `client/src/pages/Home.jsx` (`[Therapist Full Name]`, `[Clinical Psychologist · RCI Reg.]`, `[English · Hindi]`, bio, real portrait headshot) (BAAD MEI)
- [ ] Replace `[clinic-email@example.com]` in `client/src/pages/PrivacyPolicy.jsx`   (BAAD MEI)
- [x] Enable **Email/Password** provider in Firebase Console (Authentication → Sign-in method)
- [x] Add Google Calendar OAuth2 credentials to `server/.env` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GOOGLE_CALENDAR_ID`)
- [ ] Add `RAZORPAY_WEBHOOK_SECRET` and configure live Razorpay webhook URL pointing to `/api/v1/payment/webhook`   (BAAD MEI)
- [ ] Initialize real Clinic Settings (address, `HH:MM` weekly slots) & active Service Categories via Admin Dashboard     (BAAD MEI)
- [x] Add `.env.example` templates for both `client/` and `server/`
- [x] Cleanup unused dependencies & assets:
  - [x] Uninstalled unused `three`, `@react-three/fiber`, `@react-three/drei` from `client/package.json`
  - [x] Removed unused `client/src/assets/story-scene-3.jpg` and heavy `client/src/assets/file.svg` (1.33 MB)
- [x] Added deployment config (`client/vercel.json` and `client/public/_redirects` SPA rewrites for React Router)
- [ ] Run end-to-end manual QA across Booking (guest draft, `409 Conflict`, dismissed modal, expired hold), Client Portal, Admin tabs, Email reminders, and Mobile responsiveness
