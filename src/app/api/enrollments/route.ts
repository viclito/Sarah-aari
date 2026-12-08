import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { courses, enrollments, studioBatches } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { getStudioTodayIso } from "@/lib/dates";
import { sendStudioNotificationEmail } from "@/lib/email";
import { createEnrollmentSchema } from "@/lib/validation";
import { buildEnrollmentWhatsAppUrl } from "@/lib/whatsapp";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createEnrollmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid enrollment data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const db = getDb();
    const sessionUser = await getSessionUser();

    let courseTitle = data.isFreeTrial ? "Free Aari Trial Class" : "Aari Certification Track";
    let validCourseId: number | null = null;
    let defaultFeeInr = 0;

    if (data.courseId) {
      const [course] = await db
        .select({ id: courses.id, title: courses.title, feeInr: courses.feeInr })
        .from(courses)
        .where(eq(courses.id, data.courseId))
        .limit(1);
      if (!course) {
        return NextResponse.json({ error: "Selected course not found" }, { status: 404 });
      }
      validCourseId = course.id;
      courseTitle = data.isFreeTrial ? `Free Trial (${course.title})` : course.title;
      defaultFeeInr = data.isFreeTrial ? 0 : course.feeInr;
    }

    let validBatchId: number | null = null;
    if (data.batchId) {
      const [batch] = await db
        .select()
        .from(studioBatches)
        .where(eq(studioBatches.id, data.batchId))
        .limit(1);
      if (!batch) {
        return NextResponse.json({ error: "Selected batch not found" }, { status: 404 });
      }
      const [{ total }] = await db
        .select({ total: count() })
        .from(enrollments)
        .where(eq(enrollments.batchId, batch.id));
      if (Number(total) >= batch.maxCapacity) {
        return NextResponse.json(
          { error: `Batch "${batch.name}" is already at full capacity (${batch.maxCapacity} seats).` },
          { status: 409 }
        );
      }
      validBatchId = batch.id;
      if (!validCourseId && batch.courseId) {
        validCourseId = batch.courseId;
      }
    }

    const suffix = crypto.randomInt(1000, 9999);
    const referenceCode = `SAA-ENR-${suffix}`;

    const [created] = await db
      .insert(enrollments)
      .values({
        referenceCode,
        userId: sessionUser?.id ?? null,
        courseId: validCourseId,
        batchId: validBatchId,
        studentName: data.studentName,
        whatsappPhone: data.whatsappPhone,
        alternatePhone: data.alternatePhone || null,
        email: (data.email || sessionUser?.email || "").trim().toLowerCase() || null,
        dateOfBirth: data.dateOfBirth || null,
        address: data.address || null,
        city: data.city || null,
        pincode: data.pincode || null,
        guardianName: data.guardianName || null,
        guardianPhone: data.guardianPhone || null,
        admissionDate: getStudioTodayIso(),
        feeTotalInr: defaultFeeInr,
        feePaidInr: 0,
        paymentMode: null,
        learningMode: data.learningMode,
        experienceLevel: data.experienceLevel,
        isFreeTrial: data.isFreeTrial,
        preferredSlot: data.preferredSlot,
        notes: data.notes || null,
        status: "pending",
      })
      .returning();

    const whatsappUrl = buildEnrollmentWhatsAppUrl({
      referenceCode: created.referenceCode,
      studentName: created.studentName,
      courseTitle,
      learningMode: created.learningMode,
      preferredSlot: created.preferredSlot,
      isFreeTrial: created.isFreeTrial,
    });

    await sendStudioNotificationEmail({
      to: created.email,
      subject: `[${created.referenceCode}] ${courseTitle} Request — Sarah Ann Aari`,
      heading: data.isFreeTrial ? "Free Trial Booking Received" : "Class Enrollment Received",
      lines: [
        { label: "Reference Code", value: created.referenceCode },
        { label: "Student Name", value: created.studentName },
        { label: "Track", value: courseTitle },
        { label: "Mode", value: created.learningMode },
        { label: "Preferred Slot", value: created.preferredSlot },
        { label: "WhatsApp", value: created.whatsappPhone },
        ...(created.city ? [{ label: "City", value: created.city }] : []),
      ],
    });

    return NextResponse.json({ enrollment: created, whatsappUrl }, { status: 201 });
  } catch (err) {
    console.error("Create enrollment error:", err);
    return NextResponse.json({ error: "Failed to save registration" }, { status: 500 });
  }
}
