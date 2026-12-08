import { NextResponse } from "next/server";
import { and, count, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { enrollments, studioBatches, studioSlots } from "@/db/schema";
import { hasAdminPermission, requireInstructor } from "@/lib/auth";
import { getStudioTodayIso } from "@/lib/dates";
import { adminUpdateEnrollmentSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const user = auth.user!;
  if (!hasAdminPermission(user, "registrations") && !hasAdminPermission(user, "batches")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const enrollmentId = Number(id);
  if (!Number.isInteger(enrollmentId) || enrollmentId <= 0) {
    return NextResponse.json({ error: "Invalid enrollment ID" }, { status: 400 });
  }

  const parsed = adminUpdateEnrollmentSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const db = getDb();
  const data = parsed.data;

  const [existing] = await db
    .select()
    .from(enrollments)
    .where(eq(enrollments.id, enrollmentId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Enrollment not found" }, { status: 404 });
  }

  let targetBatchRow: typeof studioBatches.$inferSelect | undefined;
  if (data.batchId !== undefined && data.batchId !== null) {
    const [targetBatch] = await db
      .select()
      .from(studioBatches)
      .where(eq(studioBatches.id, data.batchId))
      .limit(1);
    if (!targetBatch) {
      return NextResponse.json({ error: "Selected batch not found" }, { status: 404 });
    }
    const [{ total }] = await db
      .select({ total: count() })
      .from(enrollments)
      .where(and(eq(enrollments.batchId, targetBatch.id), ne(enrollments.id, enrollmentId)));
    if (Number(total) >= targetBatch.maxCapacity) {
      return NextResponse.json(
        {
          error: `Batch "${targetBatch.name}" is full (${targetBatch.maxCapacity}/${targetBatch.maxCapacity} seats). Increase batch capacity first.`,
        },
        { status: 409 }
      );
    }
    targetBatchRow = targetBatch;
  }

  const patch: Partial<typeof enrollments.$inferInsert> = {};
  if (data.status !== undefined) patch.status = data.status;
  if (data.preferredSlot !== undefined) patch.preferredSlot = data.preferredSlot;
  if (data.learningMode !== undefined) patch.learningMode = data.learningMode;
  if (data.courseId !== undefined) patch.courseId = data.courseId;
  if (data.batchId !== undefined) patch.batchId = data.batchId;
  if (data.studentName !== undefined) patch.studentName = data.studentName;
  if (data.whatsappPhone !== undefined) patch.whatsappPhone = data.whatsappPhone;
  if (data.alternatePhone !== undefined) patch.alternatePhone = data.alternatePhone || null;
  if (data.email !== undefined) patch.email = data.email ? data.email.trim().toLowerCase() : null;
  if (data.dateOfBirth !== undefined) patch.dateOfBirth = data.dateOfBirth || null;
  if (data.address !== undefined) patch.address = data.address || null;
  if (data.city !== undefined) patch.city = data.city || null;
  if (data.pincode !== undefined) patch.pincode = data.pincode || null;
  if (data.guardianName !== undefined) patch.guardianName = data.guardianName || null;
  if (data.guardianPhone !== undefined) patch.guardianPhone = data.guardianPhone || null;
  if (data.admissionDate !== undefined) patch.admissionDate = data.admissionDate || null;
  if (
    data.batchId !== undefined &&
    data.batchId !== null &&
    existing.batchId !== data.batchId &&
    (data.admissionDate === undefined || data.admissionDate === (existing.admissionDate ?? ""))
  ) {
    patch.admissionDate = getStudioTodayIso();
  }
  if (targetBatchRow?.slotId && data.preferredSlot === undefined) {
    const [targetSlot] = await db
      .select()
      .from(studioSlots)
      .where(eq(studioSlots.id, targetBatchRow.slotId))
      .limit(1);
    if (targetSlot) {
      patch.preferredSlot = `${targetSlot.label} (${targetSlot.timeRange})`;
    }
  }
  if (data.feeTotalInr !== undefined) patch.feeTotalInr = data.feeTotalInr;
  if (data.feePaidInr !== undefined) patch.feePaidInr = data.feePaidInr;
  if (data.paymentMode !== undefined) patch.paymentMode = data.paymentMode || null;
  if (data.notes !== undefined) patch.notes = data.notes || null;

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "No updates provided" }, { status: 400 });
  }

  const [updated] = await db
    .update(enrollments)
    .set(patch)
    .where(eq(enrollments.id, enrollmentId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Enrollment not found" }, { status: 404 });
  }
  return NextResponse.json({ enrollment: updated });
}
