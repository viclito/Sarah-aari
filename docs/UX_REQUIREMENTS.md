# UX Requirements — Sarah Ann Aari Designer

## 1. Target Personas

1. **Aspiring Aari Learner / Home Entrepreneur**
   - *Needs*: Clear Basic-to-Bridal syllabus, transparent fees & duration, flexible online or Chennai studio timings, free trial before committing, and structured milestone feedback.
2. **Bridal & Custom Blouse Client**
   - *Needs*: High-resolution inspection of maggam, zardosi, cutwork, and silk-thread artistry, stitch-hour transparency, and quick consultation booking with Dyana Benjamin's studio.
3. **Instructor & Studio Coordinator (Dyana Benjamin & Team)**
   - *Needs*: One unified dashboard to approve trial/batch bookings, grade student practice frame uploads, update material stock & courier tracking IDs, and publish new bridal pieces.

---

## 2. Core User Flows & Acceptance Criteria

### Flow 1: Public Discovery & Editorial Showcase
- **Hero Bento**: Framed editorial headline, floating YouTube tutorial preview card, student completion milestone summary, and direct **Book Free Trial** + **Explore Materials** actions.
- **Bridal Portfolio Gallery**: Filterable by `All`, `Bridal Maggam`, `Zardosi & Cutwork`, `Silk Thread`, and `Student Showcase`. Clicking any card opens a high-detail lightbox displaying craft notes, stitch hours, and a **Book Custom Consultation** WhatsApp CTA.
- **YouTube Tutorial Hub**: Showcases curated studio lessons with direct links to `@sarahannaaridesigner` tutorials and mapped beginner/advanced courses.

### Flow 2: Free Trial & Batch Enrollment (+ WhatsApp Handoff)
- Triggered from the header CTA (**Book Free Trial**) or any course card (**Enroll Now**).
- Captures: Full Name, WhatsApp Phone, Email, Selected Course (or Free Trial), Mode (`Online Live` / `Chennai Studio` / `Hybrid`), Experience Level, and Preferred Slot (`Morning 10–12` / `Afternoon 2–4` / `Evening 6–8` / `Weekend`).
- **Outcome**:
  1. Persists record in PostgreSQL `enrollments` with a unique reference code (e.g., `SAA-ENR-4821`).
  2. Triggers an optional studio confirmation email via SMTP (gracefully non-blocking if SMTP rate-limited).
  3. Displays instant confirmation screen with a one-click **Confirm on WhatsApp (`+91 73051 05037`)** button pre-filled with the reference code, student name, and chosen slot.

### Flow 3: Aari Material Store & Courier Checkout
- Filterable by `All`, `Starter Kits`, `Stands & Frames`, `Zari & Threads`, `Needles & Tools`, and `Beads & Zardosi`, plus keyword search.
- Slide-over **Cart Drawer** maintains item quantities, tabular INR subtotals, and a **Free Pan-India Courier** progress indicator (e.g., free shipping above `₹1,999`, otherwise `₹120` flat courier estimate).
- Checkout form captures Customer Name, WhatsApp Phone, Full Shipping Address, and 6-digit Indian Pincode.
- **Outcome**: Saves itemized order in PostgreSQL (`SAA-ORD-XXXX`), decrements stock, sends SMTP confirmation if email provided, and presents a one-click itemized **Confirm Dispatch on WhatsApp (`+91 90940 47777`)** button.

### Flow 4: Student Progress Portal (`/portal`)
- Signed-in students (`Google Sign-In`) view:
  - Active enrollments & batch status (`pending`, `confirmed`, `active`, `completed`).
  - Overall stitch mastery percentage bar (brushed zari gold).
  - Module-by-module checklist (`not_started` → `submitted` → `approved` / `needs_revision`).
  - Practice frame submission form supporting Cloudinary signed photo upload (or direct `https://` image URL) and student notes.
  - Material order history with live courier status & tracking number.

### Flow 5: Instructor Admin Dashboard (`/admin`)
- Protected for `instructor` role (`SUPER_ADMIN_EMAIL`):
  - **Registrations Tab**: Filter trials/enrollments and update status (`pending` → `confirmed` → `active` → `completed`).
  - **Stitch Reviews Tab**: Inspect student practice frame submissions, enter instructor feedback notes, and mark `approved` or `needs_revision`.
  - **Material Orders & Inventory Tab**: Update order `courierStatus` (`pending`, `packed`, `shipped`, `delivered`) and `trackingNumber`, plus adjust material stock quantities.
  - **Portfolio Tab**: Publish new bridal portfolio entries with Cloudinary upload or image URL.
