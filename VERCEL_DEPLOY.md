# Deploying BloodLink on Vercel

1. MongoDB Atlas: create a free cluster, a DB user, and under Network Access allow `0.0.0.0/0`.
   Copy the connection string (`mongodb+srv://...`). Localhost MongoDB will NOT work on Vercel.
2. Push this folder (the one containing `api/`, `client/`, `server/`, `vercel.json`) to GitHub.
   Do NOT commit `.env` files (already in .gitignore).
3. Vercel -> Add New Project -> import the repo. Root Directory = the folder with `vercel.json`.
   Framework Preset: Other. Leave build/install/output settings as they are (set by vercel.json).
4. Environment Variables (Project Settings -> Environment Variables):
   MONGO_URI, JWT_SECRET, JWT_EXPIRES_IN=7d, NODE_ENV=production,
   CLIENT_URL=https://<your-project>.vercel.app,
   SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, EMAIL_FROM,
   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER (or TWILIO_MESSAGING_SERVICE_SID),
   TWILIO_VERIFY_SERVICE_SID, DEFAULT_COUNTRY_CODE=91,
   NOTIFY_EMAIL, NOTIFY_SMS, NOTIFY_ONLY_VERIFIED, ALLOW_DEV_OTP=false
   Do NOT set VITE_API_URL / VITE_SOCKET_URL (client then uses /api + polling).
5. Deploy. Check https://<your-project>.vercel.app/api/health
6. Seed data (optional): locally set MONGO_URI to the Atlas string in server/.env and run `npm --prefix server run seed`.

Local development is unchanged: run server (`cd server && npm run dev`) and client (`cd client && npm run dev`).
