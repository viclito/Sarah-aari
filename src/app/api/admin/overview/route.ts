import { NextResponse } from "next/server";
import { asc, desc, eq, inArray, ne, or } from "drizzle-orm";
import { getDb } from "@/db";
import {
  courses,
  curriculumModules,
  enrollments,
  materials,
  orderItems,
  orders,
  portfolioItems,
  studentAttendance,
  studentKitDispatches,
  studentProgress,
  studioBatches,
  studioCategories,
  studioSlots,
  users,
} from "@/db/schema";
import { hasAdminPermission, isSuperAdminUser, requireInstructor } from "@/lib/auth";
import { getStudioTodayIso, resolveBatchScheduledDays } from "@/lib/dates";
import { getStudioVisualSettings } from "@/lib/theme";

export async function GET() {
  const auth = await requireInstructor();
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const currentUser = auth.user!;
  const isSuper = isSuperAdminUser(currentUser);
  const canRegistrations = hasAdminPermission(currentUser, "registrations");
  const canBatches = hasAdminPermission(currentUser, "batches");
  const canClasses = hasAdminPermission(currentUser, "classes");
  const canReviews = hasAdminPermission(currentUser, "reviews");
  const canOrders = hasAdminPermission(currentUser, "orders");
  const canPortfolio = hasAdminPermission(currentUser, "portfolio");

  const db = getDb();
  const todayIso = getStudioTodayIso();

  const [
    enrollmentRows,
    courseRows,
    moduleRows,
    progressRows,
    orderRows,
    kitDispatchRows,
    materialRows,
    portfolioRows,
    categoryRows,
    slotRows,
    batchRows,
    todayAttendanceRows,
    teamRows,
  ] = await Promise.all([
    canRegistrations || canBatches || canClasses || canReviews || canOrders
      ? db.select().from(enrollments).orderBy(desc(enrollments.createdAt))
      : Promise.resolve([]),
    canRegistrations || canBatches || canClasses || canOrders
      ? db.select().from(courses).orderBy(asc(courses.id))
      : Promise.resolve([]),
    canClasses || canReviews
      ? db
          .select()
          .from(curriculumModules)
          .orderBy(asc(curriculumModules.courseId), asc(curriculumModules.moduleOrder))
      : Promise.resolve([]),
    canReviews
      ? db.select().from(studentProgress).orderBy(desc(studentProgress.updatedAt))
      : Promise.resolve([]),
    canOrders
      ? db.select().from(orders).orderBy(desc(orders.createdAt))
      : Promise.resolve([]),
    canOrders || canBatches
      ? db.select().from(studentKitDispatches).orderBy(desc(studentKitDispatches.createdAt))
      : Promise.resolve([]),
    canOrders || canBatches
      ? db.select().from(materials).orderBy(asc(materials.id))
      : Promise.resolve([]),
    canPortfolio
      ? db.select().from(portfolioItems).orderBy(desc(portfolioItems.id))
      : Promise.resolve([]),
    canPortfolio || canOrders
      ? db
          .select()
          .from(studioCategories)
          .orderBy(asc(studioCategories.sortOrder), asc(studioCategories.id))
      : Promise.resolve([]),
    canRegistrations || canBatches
      ? db.select().from(studioSlots).orderBy(asc(studioSlots.sortOrder), asc(studioSlots.id))
      : Promise.resolve([]),
    canBatches || canRegistrations || canOrders
      ? db.select().from(studioBatches).orderBy(desc(studioBatches.id))
      : Promise.resolve([]),
    canBatches
      ? db
          .select()
          .from(studentAttendance)
          .where(eq(studentAttendance.attendanceDate, todayIso))
      : Promise.resolve([]),
    isSuper
      ? db
          .select({
            id: users.id,
            email: users.email,
            fullName: users.fullName,
            avatarUrl: users.avatarUrl,
            role: users.role,
            adminStatus: users.adminStatus,
            adminRoleName: users.adminRoleName,
            adminPermissions: users.adminPermissions,
            adminRequestNote: users.adminRequestNote,
            createdAt: users.createdAt,
          })
          .from(users)
          .where(or(eq(users.role, "super_admin"), eq(users.role, "admin"), ne(users.adminStatus, "none")))
          .orderBy(asc(users.id))
      : Promise.resolve([]),
  ]);

  const orderIds = orderRows.map((o) => o.id);
  const itemRows =
    orderIds.length > 0
      ? await db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds))
      : [];

  const courseMap = new Map(courseRows.map((c) => [c.id, c]));
  const slotMap = new Map(slotRows.map((s) => [s.id, s]));
  const moduleMap = new Map(moduleRows.map((m) => [m.id, m]));
  const enrollmentMap = new Map(enrollmentRows.map((e) => [e.id, e]));
  const batchMap = new Map(batchRows.map((b) => [b.id, b]));

  const visual = await getStudioVisualSettings();

  return NextResponse.json({
    todayIso,
    theme: visual.effectiveTheme,
    festivalMode: visual.festivalMode,
    activeFestival: visual.activeFestival,
    anniversaryDate: visual.anniversaryDate,
    festivalAutoTheme: visual.festivalAutoTheme,
    enrollments: canRegistrations || canBatches || canClasses
      ? enrollmentRows.map((e) => ({
          ...e,
          courseTitle: e.courseId
            ? courseMap.get(e.courseId)?.title ?? "Custom Track"
            : "Free Trial Class",
          batchName: e.batchId ? batchMap.get(e.batchId)?.name ?? null : null,
          batchCode: e.batchId ? batchMap.get(e.batchId)?.batchCode ?? null : null,
        }))
      : [],
    batches: canBatches || canRegistrations
      ? batchRows.map((b) => {
          const enrolledCount = enrollmentRows.filter((e) => e.batchId === b.id).length;
          const presentTodayCount = todayAttendanceRows.filter(
            (a) => a.batchId === b.id && (a.status === "present" || a.status === "late")
          ).length;
          const course = b.courseId ? courseMap.get(b.courseId) : undefined;
          const slot = b.slotId ? slotMap.get(b.slotId) : undefined;
          return {
            ...b,
            scheduledDays: resolveBatchScheduledDays(b.scheduledDays, slot?.dayGroup),
            courseTitle: course?.title ?? "General Aari Track",
            slotLabel: slot?.label ?? "Flexible",
            slotTimeRange: slot?.timeRange ?? "",
            enrolledCount,
            presentTodayCount,
          };
        })
      : [],
    submissions: canReviews
      ? progressRows.map((p) => {
          const enr = enrollmentMap.get(p.enrollmentId);
          const mod = moduleMap.get(p.moduleId);
          return {
            ...p,
            studentName: enr?.studentName ?? "Student",
            whatsappPhone: enr?.whatsappPhone ?? "",
            moduleTitle: mod?.title ?? `Module #${p.moduleId}`,
          };
        })
      : [],
    orders: canOrders
      ? orderRows.map((ord) => ({
          ...ord,
          items: itemRows.filter((item) => item.orderId === ord.id),
        }))
      : [],
    kitDispatches:
      canOrders || canBatches
        ? kitDispatchRows.map((kd) => {
            const enr = enrollmentMap.get(kd.enrollmentId);
            const batch = kd.batchId ? batchMap.get(kd.batchId) : undefined;
            const course = enr?.courseId ? courseMap.get(enr.courseId) : undefined;
            return {
              ...kd,
              enrollmentRef: enr?.referenceCode ?? "",
              courseTitle: course?.title ?? "Studio Batch",
              batchName: batch?.name ?? null,
              batchCode: batch?.batchCode ?? null,
            };
          })
        : [],
    materials: materialRows,
    portfolio: portfolioRows,
    courses: canRegistrations || canBatches || canClasses
      ? courseRows.map((c) => ({
          ...c,
          modules: moduleRows.filter((m) => m.courseId === c.id),
        }))
      : [],
    categories: categoryRows,
    slots: slotRows,
    teamMembers: teamRows,
  });
}
