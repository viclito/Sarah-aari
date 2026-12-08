import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { courses, enrollments, studioBatches, studioSlots } from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import { getStudioTodayIso } from "@/lib/dates";
import { adminBatchStudentSchema } from "@/lib/validation";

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

  const parsed = adminBatchStudentSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid student details" },
      { status: 400 }
    );
  }

  const db = getDb();
  const data = parsed.data;

  const [batch] = await db
    .select()
    .from(studioBatches)
    .where(eq(studioBatches.id, batchId))
    .limit(1);
  if (!batch) {
    return NextResponse.json({ error: "Batch not found" }, { status: 404 });
  }

  const [{ total }] = await db
    .select({ total: count() })
    .from(enrollments)
    .where(eq(enrollments.batchId, batchId));

  if (Number(total) >= batch.maxCapacity) {
    return NextResponse.json(
      {
        error: `Batch "${batch.name}" is at full capacity (${batch.maxCapacity}/${batch.maxCapacity} students). Increase batch capacity before adding more students.`,
      },
      { status: 409 }
    );
  }

  // Case 1: Assign an existing enrollment into this batch
  if (data.existingEnrollmentId) {
    const [existing] = await db
      .select()
      .from(enrollments)
      .where(eq(enrollments.id, data.existingEnrollmentId))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Student registration not found" }, { status: 404 });
    }
    const resolvedEmail = (data.email || existing.email || "").trim().toLowerCase();
    if (!resolvedEmail) {
      return NextResponse.json(
        { error: "Student email ID is required so the student can sign in to the portal." },
        { status: 400 }
      );
    }
    const [batchSlot] = batch.slotId
      ? await db.select().from(studioSlots).where(eq(studioSlots.id, batch.slotId)).limit(1)
      : [];
    const [updated] = await db
      .update(enrollments)
      .set({
        batchId,
        email: resolvedEmail,
        courseId: existing.courseId ?? batch.courseId,
        preferredSlot: batchSlot ? `${batchSlot.label} (${batchSlot.timeRange})` : existing.preferredSlot,
        admissionDate: data.admissionDate || getStudioTodayIso(),
        status: existing.status === "pending" ? "active" : existing.status,
      })
      .where(eq(enrollments.id, existing.id))
      .returning();

    return NextResponse.json({ student: updated }, { status: 200 });
  }

  // Case 2: Create a new detailed student admission directly inside this batch
  if (!data.studentName || !data.whatsappPhone || !data.email) {
    return NextResponse.json(
      { error: "Student full name, WhatsApp phone, and portal email ID are required" },
      { status: 400 }
    );
  }

  const [course] = batch.courseId
    ? await db.select().from(courses).where(eq(courses.id, batch.courseId)).limit(1)
    : [];
  const [slot] = batch.slotId
    ? await db.select().from(studioSlots).where(eq(studioSlots.id, batch.slotId)).limit(1)
    : [];

  const suffix = crypto.randomInt(1000, 9999);
  const referenceCode = `SAA-STU-${suffix}`;

  const [created] = await db
    .insert(enrollments)
    .values({
      referenceCode,
      courseId: batch.courseId ?? null,
      batchId,
      studentName: data.studentName,
      whatsappPhone: data.whatsappPhone,
      alternatePhone: data.alternatePhone || null,
      email: data.email.trim().toLowerCase(),
      dateOfBirth: data.dateOfBirth || null,
      address: data.address || null,
      city: data.city || null,
      pincode: data.pincode || null,
      guardianName: data.guardianName || null,
      guardianPhone: data.guardianPhone || null,
      admissionDate: data.admissionDate || getStudioTodayIso(),
      feeTotalInr: data.feeTotalInr ?? course?.feeInr ?? 0,
      feePaidInr: data.feePaidInr ?? 0,
      paymentMode: data.paymentMode || null,
      learningMode:
        data.learningMode ||
        (batch.learningMode === "In-Studio" ? "Chennai Studio" : (batch.learningMode as "Online Live" | "Chennai Studio" | "Hybrid")) ||
        "Hybrid",
      experienceLevel: "Complete Beginner",
      isFreeTrial: false,
      preferredSlot: slot?.label || batch.name,
      notes: data.notes || null,
      status: "active",
    })
    .returning();

  return NextResponse.json({ student: created }, { status: 201 });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("batches");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const batchId = Number(id);
  const url = new URL(request.url);
  const enrollmentId = Number(url.searchParams.get("enrollmentId"));

  if (!Number.isInteger(batchId) || batchId <= 0 || !Number.isInteger(enrollmentId) || enrollmentId <= 0) {
    return NextResponse.json({ error: "Invalid batch or student ID" }, { status: 400 });
  }

  const db = getDb();
  const [updated] = await db
    .update(enrollments)
    .set({ batchId: null })
    .where(and(eq(enrollments.id, enrollmentId), eq(enrollments.batchId, batchId)))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Student is not in this batch" }, { status: 404 });
  }
  return NextResponse.json({ unassignedEnrollmentId: enrollmentId });
}
