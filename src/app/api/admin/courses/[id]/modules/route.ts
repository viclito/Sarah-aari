import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { courses, curriculumModules } from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import { adminModuleSchema } from "@/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("classes");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const courseId = Number(id);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return NextResponse.json({ error: "Invalid course ID" }, { status: 400 });
  }

  const parsed = adminModuleSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const db = getDb();
  const [course] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1);

  if (!course) {
    return NextResponse.json({ error: "Course not found" }, { status: 404 });
  }

  const [created] = await db
    .insert(curriculumModules)
    .values({
      courseId,
      moduleOrder: parsed.data.moduleOrder,
      title: parsed.data.title,
      stitchCount: parsed.data.stitchCount,
      description: parsed.data.description,
      youtubeTutorialUrl: parsed.data.youtubeTutorialUrl || null,
    })
    .returning();

  return NextResponse.json({ module: created }, { status: 201 });
}
