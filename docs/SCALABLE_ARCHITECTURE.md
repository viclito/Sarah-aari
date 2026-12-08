# Scalable Architecture Specification — Sarah Ann Aari Designer

## 1. System Topology

```text
Browser (Next.js App Router Client Islands)
  ├── Public Editorial Storefront & Portfolio (SSR / RSC)
  ├── Student Portal (/portal) — Google OAuth Session
  └── Instructor Admin (/admin) — RBAC Instructor Role
         │
         ├──▶ Next.js Route Handlers (/api/*)
         │       ├── Zod Request Validation
         │       ├── HMAC Session & Role Guard
         │       ├── Drizzle ORM ──▶ Neon PostgreSQL (DATABASE_URL)
         │       ├── Cloudinary Signer (CLOUDINARY_API_SECRET)
         │       └── Nodemailer SMTP (SMTP_HOST / SMTP_USER / SMTP_PASS)
         │
         ├──▶ Direct Browser-to-Cloudinary Signed Upload
         └──▶ One-Click WhatsApp Handoff (+91 73051 05037 / +91 90940 47777)
```

---

## 2. Database Schema (PostgreSQL / Drizzle ORM)

Defined in `src/db/schema.ts`:

1. **`users`**: `id`, `googleSub` (unique), `email` (unique), `fullName`, `avatarUrl`, `phone`, `role` (`'student' | 'instructor'`), `createdAt`.
2. **`courses`**: `id`, `slug` (unique), `title`, `level`, `mode`, `durationWeeks`, `feeInr`, `highlights` (text array), `isActive`, `createdAt`.
3. **`curriculum_modules`**: `id`, `courseId` (FK → `courses`), `moduleOrder`, `title`, `stitchCount`, `description`, `youtubeTutorialUrl`.
4. **`enrollments`**: `id`, `referenceCode` (unique), `userId` (nullable FK → `users`), `courseId` (nullable FK → `courses`), `studentName`, `whatsappPhone`, `email`, `learningMode`, `experienceLevel`, `isFreeTrial`, `preferredSlot`, `notes`, `status`, `createdAt`.
5. **`student_progress`**: `id`, `enrollmentId` (FK → `enrollments`), `moduleId` (FK → `curriculum_modules`), `status`, `submissionImageUrl`, `studentNotes`, `instructorFeedback`, `completedAt`, `updatedAt`.
6. **`materials`**: `id`, `slug` (unique), `name`, `category`, `priceInr`, `compareAtInr`, `stockQty`, `imageUrl`, `description`, `courierWeightGrams`, `isFeatured`.
7. **`orders`**: `id`, `orderCode` (unique), `userId` (nullable FK → `users`), `customerName`, `whatsappPhone`, `email`, `shippingAddress`, `pincode`, `shippingInr`, `totalInr`, `courierStatus`, `trackingNumber`, `createdAt`.
8. **`order_items`**: `id`, `orderId` (FK → `orders`), `materialId` (FK → `materials`), `materialName`, `quantity`, `unitPriceInr`.
9. **`portfolio_items`**: `id`, `title`, `category`, `imageUrl`, `cloudinaryPublicId`, `stitchHours`, `craftNotes`, `isFeatured`, `createdAt`.

---

## 3. API Route Contracts

| Route | Method | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Public | Verifies runtime & PostgreSQL connectivity |
| `/api/auth/google` | `GET` | Public | Redirects to Google OAuth consent screen with CSRF state |
| `/api/auth/google/callback` | `GET` | Public | Exchanges code, upserts user, applies `SUPER_ADMIN_EMAIL` role, sets session cookie |
| `/api/auth/me` | `GET` | Optional | Returns current authenticated user profile or `null` |
| `/api/auth/logout` | `POST` | Public | Clears signed session cookie |
| `/api/catalog` | `GET` | Public | Returns active courses, curriculum modules, materials, and portfolio items |
| `/api/enrollments` | `POST` | Public | Validates and inserts trial/course enrollment, sends SMTP notification, returns reference code |
| `/api/orders` | `POST` | Public | Validates items, computes server-side INR totals, decrements stock, inserts order + items |
| `/api/portal/overview` | `GET` | Student+ | Fetches signed-in learner's enrollments, syllabus progress, and material orders |
| `/api/portal/progress` | `POST` | Student+ | Submits practice frame URL & student notes for a curriculum module |
| `/api/cloudinary/sign` | `POST` | Student+ | Generates HMAC-signed Cloudinary upload signature scoped by role folder |
| `/api/admin/overview` | `GET` | Instructor | Fetches enrollments, student stitch submissions, orders, materials, and portfolio |
| `/api/admin/enrollments/[id]` | `PATCH` | Instructor | Updates enrollment status (`pending | confirmed | active | completed`) |
| `/api/admin/progress/[id]` | `PATCH` | Instructor | Grades stitch submission (`approved | needs_revision`) with feedback |
| `/api/admin/orders/[id]` | `PATCH` | Instructor | Updates courier status & tracking number |
| `/api/admin/materials/[id]` | `PATCH` | Instructor | Updates material stock or price |
| `/api/admin/portfolio` | `POST` | Instructor | Publishes a new bridal portfolio showcase entry |

---

## 4. Production Deployment & Scaling Path

- **Database Connection Pooling**: Uses `@neondatabase/serverless` HTTP/pool driver designed for serverless/edge-friendly scaling without exhausting PostgreSQL connections.
- **Media CDN**: Cloudinary acts as the sole binary media store with edge caching and `f_auto,q_auto` responsive URLs.
- **Email Reliability**: SMTP calls via `nodemailer` are wrapped in safe non-blocking error boundaries so temporary SMTP delays never fail a student's database enrollment or order confirmation.
- **Future Extensions**: Ready to layer Razorpay/UPI webhooks onto `orders.courierStatus` or automated WhatsApp Business Cloud API notifications using the same `referenceCode` and `orderCode` keys.
