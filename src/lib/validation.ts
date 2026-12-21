import { z } from "zod";

export function normalizePhone(raw: string): string {
  return raw.replace(/[^\d+]/g, "").trim();
}

export const safeMediaUrlSchema = z
  .string()
  .trim()
  .min(1, "Media URL is required")
  .max(1000)
  .refine(
    (val) => {
      if (val.startsWith("/images/")) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Must be an https:// image URL or studio /images/ path" }
  );

export const phoneSchema = z
  .string()
  .trim()
  .transform(normalizePhone)
  .refine(
    (val) => {
      const digits = val.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 15;
    },
    { message: "Enter a valid 10-15 digit WhatsApp phone number" }
  );

export const createEnrollmentSchema = z.object({
  courseId: z.number().int().positive().nullable().optional(),
  batchId: z.number().int().positive().nullable().optional(),
  studentName: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  whatsappPhone: phoneSchema,
  alternatePhone: z.string().trim().max(20).optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .transform((v) => v.toLowerCase())
    .optional()
    .or(z.literal("")),
  dateOfBirth: z.string().trim().max(20).optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  pincode: z.string().trim().max(10).optional().or(z.literal("")),
  guardianName: z.string().trim().max(120).optional().or(z.literal("")),
  guardianPhone: z.string().trim().max(20).optional().or(z.literal("")),
  learningMode: z.enum(["Online Live", "Chennai Studio", "Hybrid"]),
  experienceLevel: z
    .enum(["Complete Beginner", "Basic Chain Stitch", "Tailoring Background", "Intermediate"])
    .default("Complete Beginner"),
  isFreeTrial: z.boolean().default(false),
  preferredSlot: z.string().trim().min(2).max(80),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const createOrderSchema = z.object({
  customerName: z.string().trim().min(2, "Name is required").max(120),
  whatsappPhone: phoneSchema,
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  shippingAddress: z.string().trim().min(10, "Enter complete delivery address").max(500),
  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter a valid 6-digit Indian pincode"),
  items: z
    .array(
      z.object({
        materialId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(25),
      })
    )
    .min(1, "Cart cannot be empty")
    .max(30),
});

export const submitProgressSchema = z.object({
  enrollmentId: z.number().int().positive(),
  moduleId: z.number().int().positive(),
  submissionImageUrl: safeMediaUrlSchema,
  studentNotes: z.string().trim().max(600).optional().or(z.literal("")),
});

export const adminUpdateEnrollmentSchema = z.object({
  status: z.enum(["pending", "confirmed", "active", "completed"]).optional(),
  preferredSlot: z.string().trim().min(2).max(80).optional(),
  learningMode: z.enum(["Online Live", "Chennai Studio", "Hybrid"]).optional(),
  courseId: z.number().int().positive().nullable().optional(),
  batchId: z.number().int().positive().nullable().optional(),
  studentName: z.string().trim().min(2).max(120).optional(),
  whatsappPhone: phoneSchema.optional(),
  alternatePhone: z.string().trim().max(20).optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .email("Invalid email")
    .transform((v) => v.toLowerCase())
    .optional()
    .or(z.literal("")),
  dateOfBirth: z.string().trim().max(20).optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  pincode: z.string().trim().max(10).optional().or(z.literal("")),
  guardianName: z.string().trim().max(120).optional().or(z.literal("")),
  guardianPhone: z.string().trim().max(20).optional().or(z.literal("")),
  admissionDate: z.string().trim().max(20).optional().or(z.literal("")),
  feeTotalInr: z.number().int().min(0).max(500000).optional(),
  feePaidInr: z.number().int().min(0).max(500000).optional(),
  paymentMode: z.string().trim().max(40).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const adminReviewProgressSchema = z.object({
  status: z.enum(["approved", "needs_revision"]),
  instructorFeedback: z.string().trim().min(2).max(600),
});

export const adminUpdateOrderSchema = z.object({
  courierStatus: z.enum(["pending", "packed", "shipped", "delivered"]),
  courierPartner: z.string().trim().max(80).optional().or(z.literal("")),
  trackingNumber: z.string().trim().max(120).optional().or(z.literal("")),
  trackingUrl: z.string().trim().max(400).optional().or(z.literal("")),
});

export const adminCreateMaterialSchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(60),
  priceInr: z.number().int().min(10).max(200000),
  compareAtInr: z.number().int().min(10).max(200000).nullable().optional(),
  stockQty: z.number().int().min(0).max(10000),
  imageUrl: safeMediaUrlSchema,
  description: z.string().trim().min(5).max(800),
  courierWeightGrams: z.number().int().min(10).max(50000).default(500),
  isFeatured: z.boolean().default(false),
});

export const adminUpdateMaterialSchema = adminCreateMaterialSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  { message: "At least one material field is required" }
);

export const adminCreatePortfolioSchema = z.object({
  title: z.string().trim().min(3).max(160),
  category: z.string().trim().min(2).max(60),
  imageUrl: safeMediaUrlSchema,
  cloudinaryPublicId: z.string().trim().max(240).optional().or(z.literal("")),
  stitchHours: z.number().int().min(1).max(500).default(24),
  craftNotes: z.string().trim().min(5).max(500),
  isFeatured: z.boolean().default(false),
});

export const adminUpdatePortfolioSchema = adminCreatePortfolioSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  { message: "At least one field is required to update" }
);

export const adminCategorySchema = z.object({
  scope: z.enum(["portfolio", "material"]),
  name: z.string().trim().min(2, "Category name is required").max(60),
});

export const adminSlotSchema = z.object({
  label: z.string().trim().min(2, "Slot name is required").max(40),
  timeRange: z.string().trim().min(2, "Time range is required").max(80),
  dayGroup: z.enum(["weekday", "weekend", "daily"]).default("weekday"),
  isActive: z.boolean().default(true),
});

export const adminCourseSchema = z.object({
  title: z.string().trim().min(3).max(140),
  level: z.string().trim().min(2).max(60),
  mode: z.enum(["Online", "Studio", "Hybrid"]),
  durationWeeks: z.number().int().min(1).max(104),
  feeInr: z.number().int().min(100).max(500000),
  summary: z.string().trim().min(5).max(600),
  highlights: z.array(z.string().trim().min(1).max(200)).default([]),
  isActive: z.boolean().default(true),
});

export const adminModuleSchema = z.object({
  moduleOrder: z.number().int().min(1).max(100),
  title: z.string().trim().min(2).max(160),
  stitchCount: z.number().int().min(1).max(200).default(6),
  description: z.string().trim().min(3).max(600),
  youtubeTutorialUrl: z.string().trim().max(400).optional().or(z.literal("")),
});

export const adminAccessRequestSchema = z.object({
  note: z.string().trim().min(3, "Briefly describe your studio role").max(300),
});

export const adminTeamInviteSchema = z.object({
  email: z.string().trim().email("Enter a valid Google email address"),
  fullName: z.string().trim().min(2).max(120).optional().or(z.literal("")),
  adminRoleName: z.string().trim().min(2).max(60),
  adminPermissions: z
    .array(z.enum(["registrations", "batches", "classes", "reviews", "orders", "portfolio"]))
    .min(1, "Assign at least one permission"),
});

export const adminTeamDecisionSchema = z.object({
  action: z.enum(["approve", "reject", "revoke"]),
  adminRoleName: z.string().trim().min(2).max(60).optional(),
  adminPermissions: z
    .array(z.enum(["registrations", "batches", "classes", "reviews", "orders", "portfolio"]))
    .optional(),
});

export const adminBatchSchema = z.object({
  name: z.string().trim().min(2, "Batch name is required").max(140),
  courseId: z.number().int().positive().nullable().optional(),
  slotId: z.number().int().positive().nullable().optional(),
  learningMode: z.enum(["Online Live", "Chennai Studio", "Hybrid"]).default("Hybrid"),
  instructorName: z.string().trim().min(2).max(120).default("Demo Instructor"),
  scheduledDays: z
    .array(z.enum(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]))
    .min(1, "Select at least one class day")
    .optional(),
  startDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  endDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("")),
  maxCapacity: z.number().int().min(1).max(200),
  status: z.enum(["upcoming", "active", "completed"]).default("active"),
});

export const adminBatchStudentSchema = z
  .object({
    existingEnrollmentId: z.number().int().positive().optional(),
    studentName: z.string().trim().min(2).max(120).optional(),
    whatsappPhone: phoneSchema.optional(),
    alternatePhone: z.string().trim().max(20).optional().or(z.literal("")),
    email: z
      .string()
      .trim()
      .email("Enter a valid student email ID for portal access")
      .transform((v) => v.toLowerCase())
      .optional()
      .or(z.literal("")),
    dateOfBirth: z.string().trim().max(20).optional().or(z.literal("")),
    address: z.string().trim().max(300).optional().or(z.literal("")),
    city: z.string().trim().max(80).optional().or(z.literal("")),
    pincode: z.string().trim().max(10).optional().or(z.literal("")),
    guardianName: z.string().trim().max(120).optional().or(z.literal("")),
    guardianPhone: z.string().trim().max(20).optional().or(z.literal("")),
    admissionDate: z.string().trim().max(20).optional().or(z.literal("")),
    feeTotalInr: z.number().int().min(0).max(500000).optional(),
    feePaidInr: z.number().int().min(0).max(500000).optional(),
    paymentMode: z.string().trim().max(40).optional().or(z.literal("")),
    learningMode: z.enum(["Online Live", "Chennai Studio", "Hybrid"]).optional(),
    notes: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .superRefine((val, ctx) => {
    if (!val.existingEnrollmentId && !val.email) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["email"],
        message: "Student email ID is required for student portal login",
      });
    }
  });

export const adminMarkAttendanceSchema = z.object({
  enrollmentId: z.number().int().positive(),
  attendanceDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  status: z.enum(["present", "absent", "late", "excused"]),
  reasonCategory: z.string().trim().max(120).optional().or(z.literal("")),
  customReason: z.string().trim().max(400).optional().or(z.literal("")),
});

export const adminBulkAttendanceSchema = z.object({
  attendanceDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  status: z.enum(["present", "absent"]).default("present"),
  reasonCategory: z.string().trim().max(120).optional().or(z.literal("")),
  customReason: z.string().trim().max(400).optional().or(z.literal("")),
});

export const customerSendOtpSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .transform((v) => v.toLowerCase()),
  phone: phoneSchema,
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
});

export const customerVerifyOtpSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .transform((v) => v.toLowerCase()),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit verification code sent to your email"),
});

export const customerLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Password is required").max(100),
});

export const adminCreateKitDispatchSchema = z.object({
  enrollmentId: z.number().int().positive(),
  kitTitle: z.string().trim().min(2, "Kit name is required").max(160),
  kitNotes: z.string().trim().max(500).optional().or(z.literal("")),
  deliveryMode: z.enum(["studio_handover", "courier"]).default("studio_handover"),
  materialId: z.number().int().positive().nullable().optional(),
  deductStock: z.boolean().default(false),
  shippingAddress: z.string().trim().max(500).optional().or(z.literal("")),
  pincode: z.string().trim().max(10).optional().or(z.literal("")),
});

export const adminUpdateKitDispatchSchema = z.object({
  dispatchStatus: z.enum(["pending", "packed", "handed_over", "shipped", "delivered"]),
  deliveryMode: z.enum(["studio_handover", "courier"]).optional(),
  courierPartner: z.string().trim().max(80).optional().or(z.literal("")),
  trackingNumber: z.string().trim().max(120).optional().or(z.literal("")),
  trackingUrl: z.string().trim().max(400).optional().or(z.literal("")),
  kitNotes: z.string().trim().max(500).optional().or(z.literal("")),
});
