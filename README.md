# CoverWise Buyer's Guide MVP

A Next.js 15 / TypeScript application for creating private, no-account vehicle inspection guides.

## Features
- Admin-key protected guide creation.
- Cryptographically random 256-bit access links; only SHA-256 token hashes are stored.
- 30-day link expiry and revocation field in the database.
- Eight guided inspection sections with status ratings and notes.
- Automatic progress saving and explicit save control.
- Print-to-PDF export (choose **Save as PDF** in the browser print dialog).
- Responsive desktop and mobile UI.

## Local setup
1. Install Node.js 20.9+.
2. Copy `.env.example` to `.env` and set a long random `GUIDE_ADMIN_KEY`.
3. Install dependencies: `npm install`.
4. Create the local database: `npm run db:push`.
5. Start: `npm run dev`.

Open http://localhost:3000. Use your admin key on the home page to create a customer link.

## Deployment
Deploy to Vercel or another Node.js host. Configure `DATABASE_URL`, `GUIDE_ADMIN_KEY`, and `NEXT_PUBLIC_APP_URL`. SQLite is for local development only; use a persistent PostgreSQL database for production and update the Prisma datasource accordingly. Do not deploy SQLite on ephemeral serverless storage.

## Important MVP notes
- Customer access is bearer-link access: anyone holding the private URL can access that guide. Treat it like a password.
- Keep the admin key secret. Guide creation is protected by that key; add rate limiting and a proper admin identity layer before broad public launch.
- The checklist is a user-recorded inspection aid. It does not perform an HPI, finance, stolen, write-off, MOT, recall or mechanical verification.
- PDF export uses the browser print dialog and print stylesheet.
