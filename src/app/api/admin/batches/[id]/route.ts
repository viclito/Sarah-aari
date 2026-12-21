import { NextResponse } from "next/server";
import { asc, count, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import {
  attendanceAuditLogs,
  courses,
  enrollments,
  materials,
  studentAttendance,
  studentKitDispatches,
  studioBatches,
  studioSlots,
} from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import {
  getStudioTodayIso,
  resolveBatchScheduledDays,
  sortWeekdayCodes,
} from "@/lib/dates";
import { adminBatchSchema } from "@/lib/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("batches");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const batchId = Number(id);
  if (!Number.isInteger(batchId) || batchId <= 0) {
    return NextResponse.json({ error: "Invalid batch ID" }, { status: 400 });
  }

  const db = getDb();
  const [batch] = await db
    .select()
    .from(studioBatches)
    .where(eq(studioBatches.id, batchId))
    .limit(1);

  if (!batch) {
    return NextResponse.json({ error: "Batch not found" }, { status: 404 });
  }

  const [
    students,
    attendanceRows,
    auditLogRows,
    unassignedEnrollments,
    courseRows,
    slotRows,
    kitDispatchRows,
    materialRows,
  ] = await Promise.all([
    db
      .select()
      .from(enrollments)
      .where(eq(enrollments.batchId, batchId))
      .orderBy(asc(enrollments.studentName), asc(enrollments.id)),
    db
      .select()
      .from(studentAttendance)
      .where(eq(studentAttendance.batchId, batchId))
      .orderBy(desc(studentAttendance.attendanceDate)),
    db
      .select()
      .from(attendanceAuditLogs)
      .where(eq(attendanceAuditLogs.batchId, batchId))
      .orderBy(desc(attendanceAuditLogs.changedAt), desc(attendanceAuditLogs.id)),
    db
      .select()
      .from(enrollments)
      .where(isNull(enrollments.batchId))
      .orderBy(desc(enrollments.createdAt)),
    db.select().from(courses).orderBy(asc(courses.id)),
    db.select().from(studioSlots).orderBy(asc(studioSlots.sortOrder), asc(studioSlots.id)),
    db
      .select()
      .from(studentKitDispatches)
      .where(eq(studentKitDispatches.batchId, batchId))
      .orderBy(desc(studentKitDispatches.createdAt)),
    db.select().from(materials).orderBy(asc(materials.id)),
  ]);

  const course = batch.courseId ? courseRows.find((c) => c.id === batch.courseId) : undefined;
  const slot = batch.slotId ? slotRows.find((s) => s.id === batch.slotId) : undefined;
  const scheduledDays = resolveBatchScheduledDays(batch.scheduledDays, slot?.dayGroup);

  return NextResponse.json({
    todayIso: getStudioTodayIso(),
    batch: {
      ...batch,
      scheduledDays,
      courseTitle: course?.title ?? "General Aari Track",
      courseFeeInr: course?.feeInr ?? 0,
      slotLabel: slot?.label ?? "Flexible",
      slotTimeRange: slot?.timeRange ?? "",
      slotDayGroup: slot?.dayGroup ?? "weekday",
      enrolledCount: students.length,
    },
    students,
    attendance: attendanceRows,
    auditLogs: auditLogRows,
    unassignedEnrollments,
    courses: courseRows,
    slots: slotRows,
    kitDispatches: kitDispatchRows,
    materials: materialRows,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("batches");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const batchId = Number(id);
  if (!Number.isInteger(batchId) || batchId <= 0) {
    return NextResponse.json({ error: "Invalid batch ID" }, { status: 400 });
  }

  const parsed = adminBatchSchema.partial().safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload" },
      { status: 400 }
    );
  }

  const db = getDb();
  const data = parsed.data;

  if (data.maxCapacity !== undefined) {
    const [{ total }] = await db
      .select({ total: count() })
      .from(enrollments)
      .where(eq(enrollments.batchId, batchId));
    if (data.maxCapacity < Number(total)) {
      return NextResponse.json(
        {
          error: `Cannot reduce capacity to ${data.maxCapacity}: ${total} students are currently enrolled in this batch.`,
        },
        { status: 400 }
      );
    }
  }

  const patch: Partial<typeof studioBatches.$inferInsert> = {};
  if (data.name !== undefined) patch.name = data.name;
  if (data.courseId !== undefined) patch.courseId = data.courseId;
  if (data.slotId !== undefined) patch.slotId = data.slotId;
  if (data.learningMode !== undefined) patch.learningMode = data.learningMode;
  if (data.instructorName !== undefined) patch.instructorName = data.instructorName;
  if (data.scheduledDays !== undefined) patch.scheduledDays = sortWeekdayCodes(data.scheduledDays);
  if (data.startDate !== undefined) patch.startDate = data.startDate;
  if (data.endDate !== undefined) patch.endDate = data.endDate || null;
  if (data.maxCapacity !== undefined) patch.maxCapacity = data.maxCapacity;
  if (data.status !== undefined) patch.status = data.status;

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "No updates provided" }, { status: 400 });
  }

  const [updated] = await db
    .update(studioBatches)
    .set(patch)
    .where(eq(studioBatches.id, batchId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Batch not found" }, { status: 404 });
  }
  return NextResponse.json({ batch: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("batches");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const batchId = Number(id);
  if (!Number.isInteger(batchId) || batchId <= 0) {
    return NextResponse.json({ error: "Invalid batch ID" }, { status: 400 });
  }

  const db = getDb();
  await db.update(enrollments).set({ batchId: null }).where(eq(enrollments.batchId, batchId));
  const [deleted] = await db
    .delete(studioBatches)
    .where(eq(studioBatches.id, batchId))
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Batch not found" }, { status: 404 });
  }
  return NextResponse.json({ deletedId: batchId });
}
