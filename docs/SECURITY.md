# Security Specification — Sarah Ann Aari Designer

## 1. Authentication & Session Architecture

- **Provider**: Google OAuth 2.0 Authorization Code flow (`/api/auth/google` → `/api/auth/google/callback`) using `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- **CSRF State Verification**: Every OAuth initiation sets a short-lived `HttpOnly`, `SameSite=Lax` state cookie verified via constant-time comparison (`crypto.timingSafeEqual`) on callback.
- **Session Storage**: Verified users receive an `HttpOnly`, `SameSite=Lax`, `Secure` (in production) session cookie signed with HMAC-SHA256 (`AUTH_SECRET`). Sessions are re-validated against PostgreSQL on protected requests.
- **Role Elevation**:
  - New accounts default to `'student'`.
  - Any user whose verified Google email matches `SUPER_ADMIN_EMAIL` (case-insensitive) is automatically assigned `'instructor'` role on sign-in and persisted in `users.role`.

---

## 2. Authorization & Route Protection Matrix

| Endpoint Group | Required Auth | Role / Ownership Check |
| :--- | :--- | :--- |
| `GET /api/catalog/*` (courses, materials, portfolio) | Public | Read-only public columns |
| `POST /api/enrollments` & `POST /api/orders` | Public (optional session link) | Attaches `userId` from verified session if signed in; server computes authoritative `totalInr` from DB prices |
| `GET /api/portal/overview` | Authenticated | Returns only enrollments & orders belonging to `session.userId` (or matching verified `session.email`) |
| `POST /api/portal/progress` | Authenticated | Verifies `enrollment.userId === session.userId` (or email match) before creating/updating `student_progress` |
| `POST /api/cloudinary/sign` | Authenticated | Allows `student` uploads only to `sarah-ann-aari/submissions/<userId>`; allows `instructor` uploads to `portfolio/` and `materials/` |
| `/api/admin/*` | Authenticated | Strictly requires `session.role === 'instructor'`; returns `403 Forbidden` otherwise |

---

## 3. Input Validation & Database Safety

- **Zero Raw SQL Interpolation**: All PostgreSQL reads and mutations execute exclusively through Drizzle ORM's parameterized query builder.
- **Schema Validation (`zod`)**:
  - Phone numbers validated for Indian/international WhatsApp formats (`10–15` digits after normalization).
  - Quantities enforced as finite positive integers (`>= 1`, `<= 50`) and verified against current `materials.stockQty` inside a transaction or checked update.
  - Order totals **never** trust client-submitted prices; the server queries `materials.priceInr` from PostgreSQL to compute `totalInr`.
  - External URLs (submission links, portfolio media) restricted strictly to `https://` URLs or verified relative studio paths (`/images/...`).
- **Atomic Stock Handling**: Order creation checks availability and decrements stock safely, returning `409 Conflict` if an item is out of stock.

---

## 4. Secrets & Infrastructure Hygiene

- **Server-Only Secrets**: `DATABASE_URL`, `CLOUDINARY_API_SECRET`, `GOOGLE_CLIENT_SECRET`, `SMTP_PASS`, and `AUTH_SECRET` are accessed exclusively in server modules (`src/lib/*`, `src/app/api/*`) and never prefixed with `NEXT_PUBLIC_`.
- **Git Exclusion**: `.env` and `.env*.local` are explicitly ignored in `.gitignore`. Only `.env.example` with placeholder values is tracked.
- **Cloudinary Signing**: Signed upload parameters (`timestamp`, `folder`, `signature`) are computed server-side using `cloudinary.utils.api_sign_request`; `CLOUDINARY_API_SECRET` never leaves the server.
- **Email Safety**: SMTP notifications sanitize user-provided names and notes before rendering HTML bodies (escaping `<`, `>`, `&`, `"`, `'`) to prevent HTML injection in studio admin emails.
