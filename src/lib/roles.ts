import type { AdminPermission } from "@/db/schema";

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  "registrations",
  "batches",
  "classes",
  "reviews",
  "orders",
  "portfolio",
];

export const ADMIN_ROLE_PRESETS: Array<{
  id: string;
  name: string;
  description: string;
  permissions: AdminPermission[];
}> = [
  {
    id: "studio_manager",
    name: "Studio Manager",
    description: "Manage registrations, batches, attendance, classes, reviews, orders, and portfolio.",
    permissions: ["registrations", "batches", "classes", "reviews", "orders", "portfolio"],
  },
  {
    id: "class_instructor",
    name: "Class Instructor",
    description: "Manage student registrations, batches, attendance, classes, and stitch reviews.",
    permissions: ["registrations", "batches", "classes", "reviews"],
  },
  {
    id: "store_manager",
    name: "Store & Courier Manager",
    description: "Manage material orders, courier tracking, and store inventory.",
    permissions: ["orders"],
  },
  {
    id: "gallery_editor",
    name: "Portfolio Editor",
    description: "Publish, edit, and organize bridal portfolio works and categories.",
    permissions: ["portfolio"],
  },
];

export const PERMISSION_LABELS: Record<Exclude<AdminPermission, "team">, string> = {
  registrations: "Registrations & Schedule",
  batches: "Batches & Daily Attendance",
  classes: "Class Tracks & Syllabus",
  reviews: "Stitch Reviews",
  orders: "Orders & Material Stock",
  portfolio: "Portfolio Gallery",
};

export const ATTENDANCE_CORRECTION_REASONS = [
  "Wrongly entered by monitor",
  "Student arrived late / half-day",
  "Medical or family emergency leave",
  "Online network or power issue",
  "Studio holiday / batch rescheduled",
  "Other",
] as const;
