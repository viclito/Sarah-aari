import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  courses,
  enrollments,
  studentAttendance,
  studioBatches,
  studioSlots,
} from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import {
  defaultScheduledDaysForSlot,
  getStudioTodayIso,
  resolveBatchScheduledDays,
  sortWeekdayCodes,
} from "@/lib/dates";
import { adminBatchSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireInstructor("batches");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const db = getDb();
  const todayIso = getStudioTodayIso();

  const [batchRows, enrollmentRows, courseRows, slotRows, todayAttendanceRows] =
    await Promise.all([
      db.select().from(studioBatches).orderBy(desc(studioBatches.id)),
      db.select().from(enrollments),
      db.select().from(courses).orderBy(asc(courses.id)),
      db.select().from(studioSlots).orderBy(asc(studioSlots.sortOrder), asc(studioSlots.id)),
      db.select().from(studentAttendance).where(eq(studentAttendance.attendanceDate, todayIso)),
    ]);

  const courseMap = new Map(courseRows.map((c) => [c.id, c]));
  const slotMap = new Map(slotRows.map((s) => [s.id, s]));

  return NextResponse.json({
    todayIso,
    batches: batchRows.map((b) => {
      const course = b.courseId ? courseMap.get(b.courseId) : undefined;
      const slot = b.slotId ? slotMap.get(b.slotId) : undefined;
      const enrolledCount = enrollmentRows.filter((e) => e.batchId === b.id).length;
      const presentTodayCount = todayAttendanceRows.filter(
        (a) => a.batchId === b.id && (a.status === "present" || a.status === "late")
      ).length;
      return {
        ...b,
        scheduledDays: resolveBatchScheduledDays(b.scheduledDays, slot?.dayGroup),
        courseTitle: course?.title ?? "General Aari Track",
        slotLabel: slot?.label ?? "Flexible",
        slotTimeRange: slot?.timeRange ?? "",
        slotDayGroup: slot?.dayGroup ?? "weekday",
        enrolledCount,
        presentTodayCount,
      };
    }),
    courses: courseRows,
    slots: slotRows,
  });
}

export async function POST(request: Request) {
  const auth = await requireInstructor("batches");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = adminBatchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid batch details" },
      { status: 400 }
    );
  }

  const db = getDb();
  const data = parsed.data;
  const [slot] = data.slotId
    ? await db.select().from(studioSlots).where(eq(studioSlots.id, data.slotId)).limit(1)
    : [];

  const scheduledDays =
    data.scheduledDays && data.scheduledDays.length > 0
      ? sortWeekdayCodes(data.scheduledDays)
      : defaultScheduledDaysForSlot(slot?.dayGroup);

  const suffix = crypto.randomInt(100, 999);
  const batchCode = `SAA-BAT-${suffix}`;

  const [created] = await db
    .insert(studioBatches)
    .values({
      batchCode,
      name: data.name,
      courseId: data.courseId ?? null,
      slotId: data.slotId ?? null,
      learningMode: data.learningMode,
      instructorName: data.instructorName,
      scheduledDays,
      startDate: data.startDate,
      endDate: data.endDate || null,
      maxCapacity: data.maxCapacity,
      status: data.status,
    })
    .returning();

  return NextResponse.json({ batch: created }, { status: 201 });
}
