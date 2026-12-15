# JurisNova Law Review (JNLR)

**Advancing Law. Shaping Tomorrow.**

JurisNova Law Review (JNLR) is an independent academic legal research journal published by **Koko Legal Publications** (Founder & Publisher: **Kunal Koko**).

## Features

- **Public Academic Journal Website**: Homepage, Research Archive, Legal Articles, Current & Previous Issues, Editorial Board (Team Member Lobby), Daily Legal News & Blog, Author Guidelines, Peer Review & Ethics Policies, Research Visibility Assistance, Internships, Search, and Direct Contact Inquiry desk.
- **Email-Based Authentication**: Passwordless Email OTP and Email + Password registration/login with email-based password reset (no Firebase or Google Sign-In dependencies).
- **Private Founder Control Panel (`#/owner-access`)**: Strictly private Founder authentication, user & permission management, editorial application review with one-time activation links, approval centre for manuscripts/articles/blogs/announcements, audit logs, and automatic Founder email notifications.
- **Separate Editor & Author Portals (`#/portal`)**: Role- and track-scoped Editor Workspace (Research Papers, Legal Articles, Blogs, Peer Review) and strictly isolated Author Manuscript Submission & Tracking Dashboard with real PDF/DOC/DOCX uploads.
- **Automatic Editorial Board / Team Member Lobby Sync**: Approving an editor automatically publishes their profile, assigned job role, qualifications, affiliation, legal expertise, and biography to the public Editorial Board, stays synced with profile edits, and removes automatically if revoked or suspended.

## Requirements

- **Node.js 22.14.0+** (uses native `node:sqlite` and native TypeScript server execution)

## Local Development

```bash
npm install --legacy-peer-deps
cp .env.example .env
npm run dev
```

Open `http://localhost:3000`.

## Production Build & Deployment

Deploy on any Node 22+ host (Cloud Run, Render, Railway, VPS):

```bash
npm install --legacy-peer-deps
npm run build
NODE_ENV=production npm start
```

### Environment Variables

See `.env.example` for all supported variables:

- `APP_URL` — Public URL of your deployed JurisNova Law Review instance
- `OWNER_EMAIL` — Designated Founder email (`kunal2005singhh@gmail.com`)
- `OWNER_PASSCODE` — Optional environment-managed Founder passcode
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` — SMTP credentials for live OTP, activation, and automatic Founder notification emails
