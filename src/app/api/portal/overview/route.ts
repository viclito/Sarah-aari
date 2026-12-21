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
  studentKitDispatches,
  studentProgress,
  studioBatches,
  studioSlots,
} from "@/db/schema";
import { getSessionUser, isApprovedAdminUser } from "@/lib/auth";
import {
  addDaysIso,
  getIsoWeekdayCode,
  getStudentEffectiveJoinDate,
  getStudioTodayIso,
  resolveBatchScheduledDays,
} from "@/lib/dates";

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
      kitDispatches: [],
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

  const [courseRows, moduleRows, batchRows, slotRows, progressRows, attendanceRows, auditRows, kitDispatchRows] =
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
      enrollmentIds.length > 0
        ? db
            .select()
            .from(studentKitDispatches)
            .where(inArray(studentKitDispatches.enrollmentId, enrollmentIds))
            .orderBy(desc(studentKitDispatches.createdAt))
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
  const batchMap = new Map(batchRows.map((b) => [b.id, b]));
  const todayIso = getStudioTodayIso();

  const attendanceByKey = new Map(
    attendanceRows.map((row) => [`${row.enrollmentId}_${row.attendanceDate}`, row])
  );

  type DerivedAttendanceRow = {
    id: string;
    enrollmentId: number;
    batchId: number | null;
    batchName: string;
    attendanceDate: string;
    weekday: string;
    status: "present" | "absent" | "late" | "excused" | "unmarked";
    derivedAbsent: boolean;
  };

  const attendanceRegister: DerivedAttendanceRow[] = [];
  const seenKeys = new Set<string>();

  for (const enr of activeEnrollments) {
    const batch = enr.batchId ? batchMap.get(enr.batchId) : undefined;
    const slot = batch?.slotId ? slotMap.get(batch.slotId) : undefined;
    const scheduledDays = new Set(
      resolveBatchScheduledDays(batch?.scheduledDays, slot?.dayGroup)
    );
    const startDate = getStudentEffectiveJoinDate(enr, batch?.startDate);
    const endDate =
      batch?.endDate && batch.endDate < todayIso ? batch.endDate : todayIso;

    if (startDate <= endDate) {
      let cursor = startDate;
      let guard = 0;
      while (cursor <= endDate && guard < 366) {
        const weekday = getIsoWeekdayCode(cursor);
        if (scheduledDays.has(weekday)) {
          const key = `${enr.id}_${cursor}`;
          seenKeys.add(key);
          const recorded = attendanceByKey.get(key);
          if (recorded) {
            attendanceRegister.push({
              id: `rec-${recorded.id}`,
              enrollmentId: enr.id,
              batchId: enr.batchId,
              batchName: batch?.name ?? enr.preferredSlot,
              attendanceDate: cursor,
              weekday,
              status: recorded.status,
              derivedAbsent: false,
            });
          } else if (cursor < todayIso) {
            attendanceRegister.push({
              id: `abs-${enr.id}-${cursor}`,
              enrollmentId: enr.id,
              batchId: enr.batchId,
              batchName: batch?.name ?? enr.preferredSlot,
              attendanceDate: cursor,
              weekday,
              status: "absent",
              derivedAbsent: true,
            });
          } else {
            attendanceRegister.push({
              id: `cur-${enr.id}-${cursor}`,
              enrollmentId: enr.id,
              batchId: enr.batchId,
              batchName: batch?.name ?? enr.preferredSlot,
              attendanceDate: cursor,
              weekday,
              status: "unmarked",
              derivedAbsent: false,
            });
          }
        }
        cursor = addDaysIso(cursor, 1);
        guard += 1;
      }
    }
  }

  // Include any explicitly recorded attendance rows that fell outside scheduled range
  for (const row of attendanceRows) {
    const key = `${row.enrollmentId}_${row.attendanceDate}`;
    if (!seenKeys.has(key)) {
      const batch = batchMap.get(row.batchId);
      attendanceRegister.push({
        id: `rec-${row.id}`,
        enrollmentId: row.enrollmentId,
        batchId: row.batchId,
        batchName: batch?.name ?? "Studio Batch",
        attendanceDate: row.attendanceDate,
        weekday: getIsoWeekdayCode(row.attendanceDate),
        status: row.status,
        derivedAbsent: false,
      });
    }
  }

  attendanceRegister.sort((a, b) => b.attendanceDate.localeCompare(a.attendanceDate));

  const presentCount = attendanceRegister.filter((a) => a.status === "present").length;
  const lateCount = attendanceRegister.filter((a) => a.status === "late").length;
  const absentCount = attendanceRegister.filter((a) => a.status === "absent").length;
  const excusedCount = attendanceRegister.filter((a) => a.status === "excused").length;
  const totalCounted = presentCount + lateCount + absentCount + excusedCount;
  const attendancePercentage =
    totalCounted > 0 ? Math.round(((presentCount + lateCount) / totalCounted) * 100) : null;

  return NextResponse.json({
    todayIso,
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
    attendanceRegister,
    attendanceAuditLogs: auditRows,
    attendanceSummary: {
      present: presentCount,
      late: lateCount,
      absent: absentCount,
      excused: excusedCount,
      total: totalCounted,
      percentage: attendancePercentage,
    },
    progress: progressRows,
    orders: userOrders.map((ord) => ({
      ...ord,
      items: userOrderItems.filter((item) => item.orderId === ord.id),
    })),
    kitDispatches: kitDispatchRows,
  });
}
