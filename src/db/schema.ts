import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export type AdminPermission =
  | "registrations"
  | "batches"
  | "classes"
  | "reviews"
  | "orders"
  | "portfolio"
  | "team";

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    googleSub: text("google_sub"),
    email: text("email").notNull(),
    fullName: text("full_name").notNull(),
    avatarUrl: text("avatar_url"),
    phone: text("phone"),
    shippingAddress: text("shipping_address"),
    pincode: text("pincode"),
    passwordHash: text("password_hash"),
    emailVerified: boolean("email_verified").notNull().default(false),
    role: text("role")
      .$type<"customer" | "student" | "admin" | "super_admin">()
      .notNull()
      .default("student"),
    adminStatus: text("admin_status")
      .$type<"none" | "pending" | "approved" | "rejected">()
      .notNull()
      .default("none"),
    adminRoleName: text("admin_role_name"),
    adminPermissions: text("admin_permissions").array().notNull().default([]),
    adminRequestNote: text("admin_request_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("users_google_sub_idx").on(t.googleSub),
    uniqueIndex("users_email_idx").on(t.email),
  ]
);

export const courses = pgTable(
  "courses",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    level: text("level").notNull(),
    mode: text("mode").notNull(),
    durationWeeks: integer("duration_weeks").notNull(),
    feeInr: integer("fee_inr").notNull(),
    summary: text("summary").notNull(),
    highlights: text("highlights").array().notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("courses_slug_idx").on(t.slug)]
);

export const curriculumModules = pgTable(
  "curriculum_modules",
  {
    id: serial("id").primaryKey(),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    moduleOrder: integer("module_order").notNull(),
    title: text("title").notNull(),
    stitchCount: integer("stitch_count").notNull().default(6),
    description: text("description").notNull(),
    youtubeTutorialUrl: text("youtube_tutorial_url"),
  },
  (t) => [index("curriculum_modules_course_idx").on(t.courseId, t.moduleOrder)]
);

export const studioBatches = pgTable(
  "studio_batches",
  {
    id: serial("id").primaryKey(),
    batchCode: text("batch_code").notNull(),
    name: text("name").notNull(),
    courseId: integer("course_id").references(() => courses.id, { onDelete: "set null" }),
    slotId: integer("slot_id").references(() => studioSlots.id, { onDelete: "set null" }),
    learningMode: text("learning_mode").notNull().default("Hybrid"),
    instructorName: text("instructor_name").notNull().default("Demo Instructor"),
    scheduledDays: text("scheduled_days").array().notNull().default([]),
    startDate: text("start_date").notNull(),
    endDate: text("end_date"),
    maxCapacity: integer("max_capacity").notNull().default(15),
    status: text("status")
      .$type<"upcoming" | "active" | "completed">()
      .notNull()
      .default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("studio_batches_code_idx").on(t.batchCode)]
);

export const enrollments = pgTable(
  "enrollments",
  {
    id: serial("id").primaryKey(),
    referenceCode: text("reference_code").notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    courseId: integer("course_id").references(() => courses.id, { onDelete: "set null" }),
    batchId: integer("batch_id").references(() => studioBatches.id, { onDelete: "set null" }),
    studentName: text("student_name").notNull(),
    whatsappPhone: text("whatsapp_phone").notNull(),
    alternatePhone: text("alternate_phone"),
    email: text("email"),
    dateOfBirth: text("date_of_birth"),
    address: text("address"),
    city: text("city"),
    pincode: text("pincode"),
    guardianName: text("guardian_name"),
    guardianPhone: text("guardian_phone"),
    admissionDate: text("admission_date"),
    feeTotalInr: integer("fee_total_inr").notNull().default(0),
    feePaidInr: integer("fee_paid_inr").notNull().default(0),
    paymentMode: text("payment_mode").default("Pending"),
    learningMode: text("learning_mode").notNull(),
    experienceLevel: text("experience_level").notNull().default("Beginner"),
    isFreeTrial: boolean("is_free_trial").notNull().default(false),
    preferredSlot: text("preferred_slot").notNull(),
    notes: text("notes"),
    status: text("status")
      .$type<"pending" | "confirmed" | "active" | "completed">()
      .notNull()
      .default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("enrollments_ref_idx").on(t.referenceCode),
    index("enrollments_user_idx").on(t.userId),
    index("enrollments_email_idx").on(t.email),
    index("enrollments_batch_idx").on(t.batchId),
  ]
);

export const studentAttendance = pgTable(
  "student_attendance",
  {
    id: serial("id").primaryKey(),
    batchId: integer("batch_id")
      .notNull()
      .references(() => studioBatches.id, { onDelete: "cascade" }),
    enrollmentId: integer("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "cascade" }),
    attendanceDate: text("attendance_date").notNull(),
    status: text("status")
      .$type<"present" | "absent" | "late" | "excused">()
      .notNull()
      .default("present"),
    markedByUserId: integer("marked_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    markedByName: text("marked_by_name").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("student_attendance_unique_idx").on(
      t.batchId,
      t.enrollmentId,
      t.attendanceDate
    ),
    index("student_attendance_date_idx").on(t.batchId, t.attendanceDate),
  ]
);

export const attendanceAuditLogs = pgTable(
  "attendance_audit_logs",
  {
    id: serial("id").primaryKey(),
    attendanceId: integer("attendance_id")
      .notNull()
      .references(() => studentAttendance.id, { onDelete: "cascade" }),
    batchId: integer("batch_id")
      .notNull()
      .references(() => studioBatches.id, { onDelete: "cascade" }),
    enrollmentId: integer("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "cascade" }),
    attendanceDate: text("attendance_date").notNull(),
    previousStatus: text("previous_status").notNull(),
    newStatus: text("new_status").notNull(),
    reasonCategory: text("reason_category").notNull(),
    customReason: text("custom_reason"),
    changedByUserId: integer("changed_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    changedByName: text("changed_by_name").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("attendance_audit_batch_idx").on(t.batchId, t.changedAt)]
);

export const studentProgress = pgTable(
  "student_progress",
  {
    id: serial("id").primaryKey(),
    enrollmentId: integer("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "cascade" }),
    moduleId: integer("module_id")
      .notNull()
      .references(() => curriculumModules.id, { onDelete: "cascade" }),
    status: text("status")
      .$type<"not_started" | "submitted" | "approved" | "needs_revision">()
      .notNull()
      .default("not_started"),
    submissionImageUrl: text("submission_image_url"),
    studentNotes: text("student_notes"),
    instructorFeedback: text("instructor_feedback"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("student_progress_enrollment_module_idx").on(t.enrollmentId, t.moduleId),
  ]
);

export const materials = pgTable(
  "materials",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    priceInr: integer("price_inr").notNull(),
    compareAtInr: integer("compare_at_inr"),
    stockQty: integer("stock_qty").notNull().default(25),
    imageUrl: text("image_url").notNull(),
    description: text("description").notNull(),
    courierWeightGrams: integer("courier_weight_grams").notNull().default(500),
    isFeatured: boolean("is_featured").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("materials_slug_idx").on(t.slug),
    index("materials_category_idx").on(t.category),
  ]
);

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    orderCode: text("order_code").notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    customerName: text("customer_name").notNull(),
    whatsappPhone: text("whatsapp_phone").notNull(),
    email: text("email"),
    shippingAddress: text("shipping_address").notNull(),
    pincode: text("pincode").notNull(),
    shippingInr: integer("shipping_inr").notNull().default(0),
    totalInr: integer("total_inr").notNull(),
    courierStatus: text("courier_status")
      .$type<"pending" | "packed" | "shipped" | "delivered">()
      .notNull()
      .default("pending"),
    courierPartner: text("courier_partner"),
    trackingNumber: text("tracking_number"),
    trackingUrl: text("tracking_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("orders_code_idx").on(t.orderCode),
    index("orders_user_idx").on(t.userId),
  ]
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    materialId: integer("material_id")
      .notNull()
      .references(() => materials.id, { onDelete: "restrict" }),
    materialName: text("material_name").notNull(),
    quantity: integer("quantity").notNull(),
    unitPriceInr: integer("unit_price_inr").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)]
);

export const portfolioItems = pgTable(
  "portfolio_items",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    category: text("category").notNull(),
    imageUrl: text("image_url").notNull(),
    cloudinaryPublicId: text("cloudinary_public_id"),
    stitchHours: integer("stitch_hours").notNull().default(24),
    craftNotes: text("craft_notes").notNull(),
    isFeatured: boolean("is_featured").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("portfolio_category_idx").on(t.category)]
);

export const studioCategories = pgTable(
  "studio_categories",
  {
    id: serial("id").primaryKey(),
    scope: text("scope").$type<"portfolio" | "material">().notNull(),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("studio_categories_scope_name_idx").on(t.scope, t.name)]
);

export const studioSlots = pgTable(
  "studio_slots",
  {
    id: serial("id").primaryKey(),
    label: text("label").notNull(),
    timeRange: text("time_range").notNull(),
    dayGroup: text("day_group").$type<"weekday" | "weekend" | "daily">().notNull().default("weekday"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  }
);

export type StudioThemeKey = "red" | "yellow" | "green";

export const studioSettings = pgTable("studio_settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const emailVerifications = pgTable(
  "email_verifications",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    purpose: text("purpose").$type<"customer_signup">().notNull().default("customer_signup"),
    otpHash: text("otp_hash").notNull(),
    fullName: text("full_name").notNull(),
    phone: text("phone"),
    passwordHash: text("password_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("email_verifications_lookup_idx").on(t.email, t.purpose)]
);

export const studentKitDispatches = pgTable(
  "student_kit_dispatches",
  {
    id: serial("id").primaryKey(),
    dispatchCode: text("dispatch_code").notNull(),
    enrollmentId: integer("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "cascade" }),
    batchId: integer("batch_id").references(() => studioBatches.id, { onDelete: "set null" }),
    materialId: integer("material_id").references(() => materials.id, { onDelete: "set null" }),
    kitTitle: text("kit_title").notNull(),
    kitNotes: text("kit_notes"),
    deliveryMode: text("delivery_mode")
      .$type<"studio_handover" | "courier">()
      .notNull()
      .default("studio_handover"),
    recipientName: text("recipient_name").notNull(),
    whatsappPhone: text("whatsapp_phone").notNull(),
    shippingAddress: text("shipping_address"),
    pincode: text("pincode"),
    dispatchStatus: text("dispatch_status")
      .$type<"pending" | "packed" | "handed_over" | "shipped" | "delivered">()
      .notNull()
      .default("pending"),
    courierPartner: text("courier_partner"),
    trackingNumber: text("tracking_number"),
    trackingUrl: text("tracking_url"),
    stockDeducted: boolean("stock_deducted").notNull().default(false),
    dispatchedAt: timestamp("dispatched_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    updatedByName: text("updated_by_name"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("student_kit_dispatches_code_idx").on(t.dispatchCode),
    index("student_kit_dispatches_enrollment_idx").on(t.enrollmentId),
    index("student_kit_dispatches_batch_idx").on(t.batchId),
  ]
);

export type User = typeof users.$inferSelect;
export type Course = typeof courses.$inferSelect;
export type CurriculumModule = typeof curriculumModules.$inferSelect;
export type Enrollment = typeof enrollments.$inferSelect;
export type StudentProgressRow = typeof studentProgress.$inferSelect;
export type Material = typeof materials.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type PortfolioItem = typeof portfolioItems.$inferSelect;
export type StudioCategory = typeof studioCategories.$inferSelect;
export type StudioSlot = typeof studioSlots.$inferSelect;
export type StudioBatch = typeof studioBatches.$inferSelect;
export type StudentAttendanceRow = typeof studentAttendance.$inferSelect;
export type AttendanceAuditLogRow = typeof attendanceAuditLogs.$inferSelect;
export type EmailVerificationRow = typeof emailVerifications.$inferSelect;
export type StudentKitDispatchRow = typeof studentKitDispatches.$inferSelect;
