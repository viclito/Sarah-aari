# Performance Specification — Sarah Ann Aari Designer

## 1. Performance Goals & Core Web Vitals Budgets

High-resolution bridal Aari embroidery photography is central to conversion, yet Indian mobile learners frequently browse on 4G connections. The application targets strict Core Web Vitals budgets:

| Metric | Target (Mobile 4G) | Enforcement Strategy |
| :--- | :--- | :--- |
| **LCP** (Largest Contentful Paint) | `<= 2.2s` | Server-rendered hero media, `priority` image preloading, zero client-side data waterfall for above-the-fold sections |
| **INP** (Interaction to Next Paint) | `<= 150ms` | Lightweight client islands for Cart Drawer, Filter Tabs, and Trial Modal; zero heavy runtime animation libraries |
| **CLS** (Cumulative Layout Shift) | `<= 0.05` | Explicit `aspect-ratio` containers on all portfolio/product cards; `next/font/google` with `display: swap` |
| **Initial JS Bundle (Public Home)** | `<= 140 kB` gzipped | Keep catalog fetching in Server Components; defer Portal & Admin forms to `/portal` and `/admin` routes |

---

## 2. Media & Cloudinary Optimization

- **Automatic Format & Quality**: All Cloudinary-hosted portfolio photos and student practice frame submissions use delivery transformations `f_auto,q_auto` (serving AVIF/WebP where supported).
- **Responsive Sizing (`c_limit,w_<px>`)**:
  - Portfolio & Material cards: `w_800,c_limit,f_auto,q_auto`
  - Hero editorial showcase: `w_1280,c_limit,f_auto,q_auto`
  - Lightbox zoom inspection: `w_1600,c_limit,f_auto,q_auto`
- **Resilient Fallbacks**: Every gallery and store card supports curated studio SVG/local fallback assets when an external image is unavailable or Cloudinary is unconfigured in local previews, preventing broken image icons or layout shifts.
- **Direct Browser Uploads**: Student stitch submissions upload directly from the browser to Cloudinary using short-lived server-generated HMAC signatures (`/api/cloudinary/sign`), keeping large binary payloads off the Next.js API runtime.

---

## 3. Rendering, Data Fetching & Caching

- **Server-First Catalog Rendering**: Public catalog data (`courses`, `curriculum_modules`, `materials`, `portfolio_items`) is queried directly on the server in `src/app/page.tsx` via Drizzle ORM over Neon's serverless HTTP/WebSocket pool, eliminating client-side fetch waterfalls on initial load.
- **Minimal Hydration Surface**: Static editorial sections (Institute Story, Heritage Strip, Studio Location) render as pure Server Components. Only interactive controls (Category Filters, Cart Drawer, Registration Modal, Lightbox) ship client JavaScript.
- **Database Query Discipline**:
  - Select only required columns on public catalog endpoints.
  - Index foreign keys and frequent filter columns (`courses.slug`, `materials.category`, `enrollments.reference_code`, `orders.order_code`, `portfolio_items.category`).
  - Use batched `inArray` or join queries for order items and student progress modules rather than N+1 loops.

---

## 4. Typography & Animation Discipline

- **Font Loading**: `Barlow Condensed` (700) and `Plus Jakarta Sans` (400, 600, 700) are loaded via `next/font/google` in `src/app/layout.tsx`, self-hosted automatically by Next.js with zero external FOIT flash.
- **Compositor-Only Motion**: Interactive transitions (card hover lifts, drawer slide-overs, modal backdrops) animate strictly `transform` and `opacity` with durations `<= 200ms` (`cubic-bezier(0.22, 1, 0.36, 1)`). Never animate `width`, `height`, `top`, `left`, or `box-shadow` continuously.
- **Reduced Motion**: Respect `@media (prefers-reduced-motion: reduce)` across all utility transitions.
