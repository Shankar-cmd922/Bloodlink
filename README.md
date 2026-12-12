# BloodLink – Smart Blood Donor & Emergency Finder

A full-stack MERN web platform that helps recipients connect with registered, available blood donors and coordinate donations through consent-based channels.

> **Medical Safety Notice:** BloodLink is a donor discovery and coordination platform, not a medical decision-making system. Blood group compatibility, screening, testing, and final donor eligibility decisions must remain with qualified healthcare professionals and authorized blood banks.

## Tech Stack
- **Frontend:** React.js (Vite), React Router, Tailwind CSS, Axios, Socket.IO Client, Leaflet (OpenStreetMap), Lucide React
- **Backend:** Node.js, Express.js, Socket.IO, JWT, bcryptjs, express-validator, Helmet, Morgan
- **Database:** MongoDB, Mongoose

## Running Locally

### 1. Prerequisites
- Node.js 18+ and npm
- MongoDB running locally on `mongodb://127.0.0.1:27017/bloodlink` (or update `server/.env` with your MongoDB Atlas URI)

### 2. Backend Setup & Seed Demo Data
```powershell
cd server
npm install
npm run seed
npm run dev
```
Backend runs at `http://localhost:5000` (health check: `GET /api/health`).

### 3. Frontend Setup
```powershell
cd client
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

## Demo Credentials (Created by `npm run seed`)
| Role | Email | Password |
| :--- | :--- | :--- |
| **Administrator** | `admin@bloodlink.org` | `Admin@123` |
| **Donor (B+, Bengaluru)** | `aarav@bloodlink.org` | `Donor@123` |
| **Recipient (Bengaluru)** | `priya@bloodlink.org` | `Recipient@123` |

## Email & SMS Notifications

Every notification (new matching blood request, donor accepted/declined, status updates, verification, report review) is delivered on **three channels**: in-app (Socket.IO), **email** (SMTP via nodemailer) and **SMS** (Twilio). Delivery results are stored in `Notification.delivery`.

1. `cd server && npm install` (installs `nodemailer`)
2. Fill these in `server/.env` (see `.env.example`):
   - Email: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` (Gmail: use an App Password)
   - SMS: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` (or `TWILIO_MESSAGING_SERVICE_SID`), `DEFAULT_COUNTRY_CODE`
3. Test: `npm run test:notify -- you@example.com +919876543210`
4. Restart the server.

If credentials are missing, messages are printed in the server console (marked `skipped`) so the app keeps working in development. Use `NOTIFY_EMAIL=false` / `NOTIFY_SMS=false` to disable a channel. Twilio trial accounts can only text verified numbers, and the seeded demo phone numbers are fake.

## Email & Phone Verification

Users automatically receive 6-digit verification codes on their registered email and phone number upon signup, and can also request/resend codes or edit their email/phone from the **Donor / Recipient dashboard** ("Verify your contact details" card). Codes are valid for 10 minutes (1 resend per minute, 5 attempts) and stored only as HMAC hashes (or verified via Twilio Verify when `TWILIO_VERIFY_SERVICE_SID` is configured).

- API: `POST /api/auth/verify/send` `{channel: "email"|"phone"}`, `POST /api/auth/verify/confirm` `{channel, code}`, and `PATCH /api/auth/profile` `{name?, email?, phone?}`
- Email/SMS alerts are sent **only to verified contacts** (set `NOTIFY_ONLY_VERIFIED=false` to message unverified ones too).
- Changing an email address or phone number resets its verified status and clears any pending code.
- Real delivery is enforced by default (`ALLOW_DEV_OTP=false`). Configure SMTP and Twilio credentials in `server/.env` and test with `npm run test:notify -- you@example.com +919876543210`.
- Existing users created before this update start as "not verified" and must verify once. Demo seed users are pre-verified.
