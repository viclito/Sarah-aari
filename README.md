# Sarah Ann Aari Designer — Studio Website, Learning Portal & Material Store

Official web platform for **Sarah Ann Aari Designer and Tailoring Institute** (Kodungaiyur, Chennai — led by Dyana Benjamin), unifying bridal Aari portfolio showcases, structured class & free-trial registrations, courier-ready material ordering, student stitch-mastery tracking, and instructor management.

---

## Specification Suite

All engineering, design, security, and product specifications live in `docs/`:

| Document | Focus |
| :--- | :--- |
| [Performance Specification](./docs/PERFORMANCE.md) | Core Web Vitals budgets, Cloudinary `f_auto,q_auto` responsive delivery, RSC data loading, font & animation discipline |
| [Design & Taste-Skill Guide](./docs/DESIGN_TASTE_SKILL.md) | 60-30-10 Emerald/Ivory/Zari Gold palette, `Barlow Condensed` + `Plus Jakarta Sans` typography, editorial bento rules, anti-slop checklist |
| [Security Specification](./docs/SECURITY.md) | Google OAuth 2.0 + signed HTTP-only sessions, RBAC (`student` / `instructor`), Drizzle parameterized queries, Zod validation, Cloudinary HMAC signing |
| [UX Requirements](./docs/UX_REQUIREMENTS.md) | Target personas, public discovery, free-trial & course enrollment + WhatsApp handoff, material checkout, Student & Instructor portals |
| [Scalable Architecture](./docs/SCALABLE_ARCHITECTURE.md) | Next.js App Router + Neon PostgreSQL (Drizzle ORM) + Cloudinary + Nodemailer SMTP architecture, schema & API contracts |

---

## Tech Stack

- **Framework**: Next.js 15 (App Router, TypeScript, React 19)
- **Styling**: Tailwind CSS v4 with editorial bento design tokens
- **Database**: Neon PostgreSQL (`@neondatabase/serverless`) + Drizzle ORM
- **Authentication**: Google OAuth 2.0 with HMAC-SHA256 signed HTTP-only session cookies & `SUPER_ADMIN_EMAIL` role elevation
- **Media Pipeline**: Cloudinary signed direct browser uploads (`f_auto,q_auto`) with resilient static/SVG fallbacks
- **Email & Handoff**: Nodemailer (`SMTP_*`) confirmations + one-click pre-filled WhatsApp dispatch (`+91 73051 05037` / `+91 90940 47777`)

---

## Local Setup

1. **Configure Environment Variables**:
   Copy `.env.example` to `.env` (or update the existing `.env`) with your Neon PostgreSQL `DATABASE_URL`, Cloudinary credentials, Google OAuth client ID/secret, `SUPER_ADMIN_EMAIL`, and SMTP settings.
   > In Google Cloud Console, add `http://localhost:3000/api/auth/google/callback` to your OAuth Authorized Redirect URIs.

2. **Install Dependencies**:
   ```bash
   npm install
   ```

3. **Push Schema & Seed Initial Studio Data**:
   ```bash
   npm run db:push
   npm run db:seed
   ```

4. **Start Development Server (Port 3000)**:
   ```bash
   npm run dev
   ```

---

## Available Scripts

- `npm run dev` — Start Next.js development server on port `3000`
- `npm run build` — Production build
- `npm run start` — Serve production build on port `3000`
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run db:push` — Push Drizzle schema changes directly to PostgreSQL
- `npm run db:generate` — Generate SQL migration files
- `npm run db:seed` — Seed initial courses, curriculum modules, materials, and bridal portfolio items idempotently
