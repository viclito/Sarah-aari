import { NextResponse } from "next/server";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { curriculumModules, enrollments, studentProgress } from "@/db/schema";
import { getSessionUser, isApprovedAdminUser } from "@/lib/auth";
import { submitProgressSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = submitProgressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid progress submission" },
        { status: 400 }
      );
    }

    const { enrollmentId, moduleId, submissionImageUrl, studentNotes } = parsed.data;
    const db = getDb();
    const userEmail = user.email.trim().toLowerCase();
    const isAdmin = isApprovedAdminUser(user);

    const [enrollment] = await db
      .select()
      .from(enrollments)
      .where(
        isAdmin
          ? eq(enrollments.id, enrollmentId)
          : and(
              eq(enrollments.id, enrollmentId),
              isNotNull(enrollments.batchId),
              sql`lower(${enrollments.email}) = ${userEmail}`
            )
      )
      .limit(1);

    if (!enrollment) {
      return NextResponse.json(
        {
          error:
            "Your email must be added to a studio batch by the administration before submitting stitch frames.",
        },
        { status: 403 }
      );
    }

    const [mod] = await db
      .select()
      .from(curriculumModules)
      .where(eq(curriculumModules.id, moduleId))
      .limit(1);

    if (!mod || (enrollment.courseId && mod.courseId !== enrollment.courseId)) {
      return NextResponse.json(
        { error: "Module does not belong to this enrollment" },
        { status: 400 }
      );
    }

    const existing = await db
      .select()
      .from(studentProgress)
      .where(
        and(
          eq(studentProgress.enrollmentId, enrollmentId),
          eq(studentProgress.moduleId, moduleId)
        )
      )
      .limit(1);

    if (existing[0]) {
      const [updated] = await db
        .update(studentProgress)
        .set({
          status: "submitted",
          submissionImageUrl,
          studentNotes: studentNotes || null,
          updatedAt: new Date(),
        })
        .where(eq(studentProgress.id, existing[0].id))
        .returning();

      return NextResponse.json({ progress: updated });
    }

    const [inserted] = await db
      .insert(studentProgress)
      .values({
        enrollmentId,
        moduleId,
        status: "submitted",
        submissionImageUrl,
        studentNotes: studentNotes || null,
      })
      .returning();

    return NextResponse.json({ progress: inserted }, { status: 201 });
  } catch (err) {
    console.error("Submit progress error:", err);
    return NextResponse.json({ error: "Failed to submit practice photo" }, { status: 500 });
  }
}
