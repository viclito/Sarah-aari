import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  attendanceAuditLogs,
  enrollments,
  studentAttendance,
  studioBatches,
  studioSlots,
} from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import {
  getIsoWeekdayCode,
  getStudentEffectiveJoinDate,
  getStudioTodayIso,
  resolveBatchScheduledDays,
} from "@/lib/dates";
import { adminBulkAttendanceSchema, adminMarkAttendanceSchema } from "@/lib/validation";

export async function POST(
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

  const parsed = adminMarkAttendanceSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid attendance payload" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const todayIso = getStudioTodayIso();
  if (data.attendanceDate > todayIso) {
    return NextResponse.json(
      { error: "Cannot mark attendance for a future date." },
      { status: 400 }
    );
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

  const [slot] = batch.slotId
    ? await db.select().from(studioSlots).where(eq(studioSlots.id, batch.slotId)).limit(1)
    : [];
  const scheduledDays = resolveBatchScheduledDays(batch.scheduledDays, slot?.dayGroup);
  const weekday = getIsoWeekdayCode(data.attendanceDate);

  if (!scheduledDays.includes(weekday)) {
    return NextResponse.json(
      {
        error: `No class scheduled on ${weekday} for this batch (scheduled days: ${scheduledDays.join(", ")}).`,
      },
      { status: 400 }
    );
  }

  if (data.attendanceDate < batch.startDate) {
    return NextResponse.json(
      { error: `Batch starts on ${batch.startDate}; earlier dates are disabled.` },
      { status: 400 }
    );
  }

  if (batch.endDate && data.attendanceDate > batch.endDate) {
    return NextResponse.json(
      { error: `Batch ended on ${batch.endDate}; attendance cannot be marked after end date.` },
      { status: 400 }
    );
  }

  const [student] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.id, data.enrollmentId), eq(enrollments.batchId, batchId)))
    .limit(1);

  if (!student) {
    return NextResponse.json(
      { error: "Student is not enrolled in this batch" },
      { status: 404 }
    );
  }

  const studentJoinDate = getStudentEffectiveJoinDate(student, batch.startDate);
  if (data.attendanceDate < studentJoinDate) {
    return NextResponse.json(
      {
        error: `${student.studentName} joined on ${studentJoinDate}; attendance for previous dates is disabled.`,
      },
      { status: 400 }
    );
  }

  const isPastDate = data.attendanceDate < todayIso;
  const reasonCategory = (data.reasonCategory || "").trim();
  const customReason = (data.customReason || "").trim();

  if (isPastDate && !reasonCategory) {
    return NextResponse.json(
      {
        error:
          "Changing or entering past-date attendance requires selecting a reason (e.g., Wrongly entered by monitor).",
      },
      { status: 400 }
    );
  }

  if (reasonCategory === "Other" && customReason.length < 3) {
    return NextResponse.json(
      { error: "Please write a brief custom reason (at least 3 characters) when selecting Other." },
      { status: 400 }
    );
  }

  const [existing] = await db
    .select()
    .from(studentAttendance)
    .where(
      and(
        eq(studentAttendance.batchId, batchId),
        eq(studentAttendance.enrollmentId, data.enrollmentId),
        eq(studentAttendance.attendanceDate, data.attendanceDate)
      )
    )
    .limit(1);

  const actor = auth.user!;
  const actorId = actor.id > 0 ? actor.id : null;
  const actorName = actor.fullName || actor.email || "Studio Admin";

  let savedRow;
  if (existing) {
    const [updated] = await db
      .update(studentAttendance)
      .set({
        status: data.status,
        markedByUserId: actorId,
        markedByName: actorName,
        updatedAt: new Date(),
      })
      .where(eq(studentAttendance.id, existing.id))
      .returning();
    savedRow = updated;
  } else {
    const [inserted] = await db
      .insert(studentAttendance)
      .values({
        batchId,
        enrollmentId: data.enrollmentId,
        attendanceDate: data.attendanceDate,
        status: data.status,
        markedByUserId: actorId,
        markedByName: actorName,
      })
      .returning();
    savedRow = inserted;
  }

  let auditLog = null;
  const statusChanged = existing ? existing.status !== data.status : true;
  if (isPastDate || (reasonCategory && statusChanged)) {
    const [insertedLog] = await db
      .insert(attendanceAuditLogs)
      .values({
        attendanceId: savedRow.id,
        batchId,
        enrollmentId: data.enrollmentId,
        attendanceDate: data.attendanceDate,
        previousStatus: existing?.status ?? "unmarked",
        newStatus: data.status,
        reasonCategory: reasonCategory || "Correction",
        customReason: customReason || null,
        changedByUserId: actorId,
        changedByName: actorName,
      })
      .returning();
    auditLog = insertedLog;
  }

  return NextResponse.json({ attendance: savedRow, auditLog });
}

export async function PUT(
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

  const parsed = adminBulkAttendanceSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid bulk attendance payload" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const todayIso = getStudioTodayIso();
  if (data.attendanceDate > todayIso) {
    return NextResponse.json(
      { error: "Cannot mark attendance for a future date." },
      { status: 400 }
    );
  }

  const isPastDate = data.attendanceDate < todayIso;
  const reasonCategory = (data.reasonCategory || "").trim();
  const customReason = (data.customReason || "").trim();

  if (isPastDate && !reasonCategory) {
    return NextResponse.json(
      { error: "Past-date bulk attendance update requires a reason." },
      { status: 400 }
    );
  }

  if (reasonCategory === "Other" && customReason.length < 3) {
    return NextResponse.json(
      { error: "Please write a custom reason when selecting Other." },
      { status: 400 }
    );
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

  const [slot] = batch.slotId
    ? await db.select().from(studioSlots).where(eq(studioSlots.id, batch.slotId)).limit(1)
    : [];
  const scheduledDays = resolveBatchScheduledDays(batch.scheduledDays, slot?.dayGroup);
  const weekday = getIsoWeekdayCode(data.attendanceDate);

  if (!scheduledDays.includes(weekday)) {
    return NextResponse.json(
      {
        error: `No class scheduled on ${weekday} for this batch (scheduled days: ${scheduledDays.join(", ")}).`,
      },
      { status: 400 }
    );
  }

  if (data.attendanceDate < batch.startDate) {
    return NextResponse.json(
      { error: `Batch starts on ${batch.startDate}; cannot mark attendance before start date.` },
      { status: 400 }
    );
  }

  if (batch.endDate && data.attendanceDate > batch.endDate) {
    return NextResponse.json(
      { error: `Batch ended on ${batch.endDate}.` },
      { status: 400 }
    );
  }

  const students = await db
    .select()
    .from(enrollments)
    .where(eq(enrollments.batchId, batchId));

  if (students.length === 0) {
    return NextResponse.json({ error: "No students assigned to this batch yet" }, { status: 400 });
  }

  const eligibleStudents = students.filter(
    (stu) => getStudentEffectiveJoinDate(stu, batch.startDate) <= data.attendanceDate
  );

  if (eligibleStudents.length === 0) {
    return NextResponse.json(
      { error: `No enrolled students had joined on or before ${data.attendanceDate}.` },
      { status: 400 }
    );
  }

  const existingRows = await db
    .select()
    .from(studentAttendance)
    .where(
      and(
        eq(studentAttendance.batchId, batchId),
        eq(studentAttendance.attendanceDate, data.attendanceDate)
      )
    );
  const existingMap = new Map(existingRows.map((r) => [r.enrollmentId, r]));

  const actor = auth.user!;
  const actorId = actor.id > 0 ? actor.id : null;
  const actorName = actor.fullName || actor.email || "Studio Admin";

  let updatedCount = 0;
  for (const stu of eligibleStudents) {
    const existing = existingMap.get(stu.id);
    if (existing && existing.status === data.status) {
      continue;
    }

    let savedId: number;
    if (existing) {
      const [upd] = await db
        .update(studentAttendance)
        .set({
          status: data.status,
          markedByUserId: actorId,
          markedByName: actorName,
          updatedAt: new Date(),
        })
        .where(eq(studentAttendance.id, existing.id))
        .returning({ id: studentAttendance.id });
      savedId = upd.id;
    } else {
      const [ins] = await db
        .insert(studentAttendance)
        .values({
          batchId,
          enrollmentId: stu.id,
          attendanceDate: data.attendanceDate,
          status: data.status,
          markedByUserId: actorId,
          markedByName: actorName,
        })
        .returning({ id: studentAttendance.id });
      savedId = ins.id;
    }

    if (isPastDate || reasonCategory) {
      await db.insert(attendanceAuditLogs).values({
        attendanceId: savedId,
        batchId,
        enrollmentId: stu.id,
        attendanceDate: data.attendanceDate,
        previousStatus: existing?.status ?? "unmarked",
        newStatus: data.status,
        reasonCategory: reasonCategory || "Bulk update",
        customReason: customReason || null,
        changedByUserId: actorId,
        changedByName: actorName,
      });
    }
    updatedCount += 1;
  }

  return NextResponse.json({
    updatedCount,
    totalStudents: eligibleStudents.length,
    attendanceDate: data.attendanceDate,
    status: data.status,
  });
}
