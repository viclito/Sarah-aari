import { NextResponse } from "next/server";
import { asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  attendanceAuditLogs,
  courses,
  curriculumModules,
  enrollments,
  orderItems,
  orders,
  studentAttendance,
  studentProgress,
  studioBatches,
  studioSlots,
} from "@/db/schema";
import { getSessionUser, isApprovedAdminUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const userEmail = user.email.trim().toLowerCase();
  const isAdmin = isApprovedAdminUser(user);

  const matchedEnrollments = await db
    .select()
    .from(enrollments)
    .where(or(eq(enrollments.userId, user.id), sql`lower(${enrollments.email}) = ${userEmail}`))
    .orderBy(desc(enrollments.createdAt));

  // Only enrollments explicitly added to a studio batch with this email unlock the Student Portal
  const approvedBatchEnrollments = matchedEnrollments.filter(
    (e) => e.batchId !== null && (e.email ?? "").trim().toLowerCase() === userEmail
  );
  const pendingRequests = matchedEnrollments.filter((e) => e.batchId === null);
  const portalApproved = approvedBatchEnrollments.length > 0;

  if (!portalApproved && !isAdmin) {
    const [activeCourses, activeSlots] = await Promise.all([
      db.select().from(courses).where(eq(courses.isActive, true)).orderBy(asc(courses.id)),
      db
        .select()
        .from(studioSlots)
        .where(eq(studioSlots.isActive, true))
        .orderBy(asc(studioSlots.sortOrder), asc(studioSlots.id)),
    ]);

    return NextResponse.json({
      portalAccess: "pending_approval" as const,
      isAdminPreview: false,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        role: user.role,
      },
      pendingRequests,
      availableCourses: activeCourses,
      availableSlots: activeSlots,
      enrollments: [],
      courses: [],
      modules: [],
      batches: [],
      attendance: [],
      attendanceAuditLogs: [],
      attendanceSummary: {
        present: 0,
        late: 0,
        absent: 0,
        excused: 0,
        total: 0,
        percentage: null,
      },
      progress: [],
      orders: [],
    });
  }

  const activeEnrollments = approvedBatchEnrollments;
  const courseIds = Array.from(
    new Set(
      activeEnrollments
        .map((e) => e.courseId)
        .filter((id): id is number => typeof id === "number")
    )
  );

  const batchIds = Array.from(
    new Set(
      activeEnrollments
        .map((e) => e.batchId)
        .filter((id): id is number => typeof id === "number")
    )
  );

  const enrollmentIds = activeEnrollments.map((e) => e.id);

  const [courseRows, moduleRows, batchRows, slotRows, progressRows, attendanceRows, auditRows] =
    await Promise.all([
      courseIds.length > 0
        ? db.select().from(courses).where(inArray(courses.id, courseIds))
        : Promise.resolve([]),
      courseIds.length > 0
        ? db
            .select()
            .from(curriculumModules)
            .where(inArray(curriculumModules.courseId, courseIds))
            .orderBy(asc(curriculumModules.moduleOrder))
        : Promise.resolve([]),
      batchIds.length > 0
        ? db.select().from(studioBatches).where(inArray(studioBatches.id, batchIds))
        : Promise.resolve([]),
      db.select().from(studioSlots).orderBy(asc(studioSlots.sortOrder)),
      enrollmentIds.length > 0
        ? db.select().from(studentProgress).where(inArray(studentProgress.enrollmentId, enrollmentIds))
        : Promise.resolve([]),
      enrollmentIds.length > 0
        ? db
            .select()
            .from(studentAttendance)
            .where(inArray(studentAttendance.enrollmentId, enrollmentIds))
            .orderBy(desc(studentAttendance.attendanceDate))
        : Promise.resolve([]),
      enrollmentIds.length > 0
        ? db
            .select()
            .from(attendanceAuditLogs)
            .where(inArray(attendanceAuditLogs.enrollmentId, enrollmentIds))
            .orderBy(desc(attendanceAuditLogs.changedAt))
        : Promise.resolve([]),
    ]);

  const userOrders = await db
    .select()
    .from(orders)
    .where(or(eq(orders.userId, user.id), sql`lower(${orders.email}) = ${userEmail}`))
    .orderBy(desc(orders.createdAt));

  const orderIds = userOrders.map((o) => o.id);
  const userOrderItems =
    orderIds.length > 0
      ? await db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds))
      : [];

  const slotMap = new Map(slotRows.map((s) => [s.id, s]));

  const presentOrLate = attendanceRows.filter(
    (a) => a.status === "present" || a.status === "late"
  ).length;
  const totalMarked = attendanceRows.length;
  const attendancePercentage =
    totalMarked > 0 ? Math.round((presentOrLate / totalMarked) * 100) : null;

  return NextResponse.json({
    portalAccess: !portalApproved && isAdmin ? ("admin_preview" as const) : ("approved" as const),
    isAdminPreview: !portalApproved && isAdmin,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      role: user.role,
    },
    pendingRequests: [],
    availableCourses: [],
    availableSlots: [],
    enrollments: activeEnrollments,
    courses: courseRows,
    modules: moduleRows,
    batches: batchRows.map((b) => {
      const slot = b.slotId ? slotMap.get(b.slotId) : undefined;
      return {
        ...b,
        slotLabel: slot?.label ?? "Studio Slot",
        slotTimeRange: slot?.timeRange ?? "",
      };
    }),
    attendance: attendanceRows,
    attendanceAuditLogs: auditRows,
    attendanceSummary: {
      present: attendanceRows.filter((a) => a.status === "present").length,
      late: attendanceRows.filter((a) => a.status === "late").length,
      absent: attendanceRows.filter((a) => a.status === "absent").length,
      excused: attendanceRows.filter((a) => a.status === "excused").length,
      total: totalMarked,
      percentage: attendancePercentage,
    },
    progress: progressRows,
    orders: userOrders.map((ord) => ({
      ...ord,
      items: userOrderItems.filter((item) => item.orderId === ord.id),
    })),
  });
}
