import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { studentProgress } from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import { adminReviewProgressSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("reviews");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const progressId = Number(id);
  if (!Number.isInteger(progressId) || progressId <= 0) {
    return NextResponse.json({ error: "Invalid submission ID" }, { status: 400 });
  }

  const parsed = adminReviewProgressSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const db = getDb();
  const [updated] = await db
    .update(studentProgress)
    .set({
      status: parsed.data.status,
      instructorFeedback: parsed.data.instructorFeedback,
      completedAt: parsed.data.status === "approved" ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(studentProgress.id, progressId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Submission not found" }, { status: 404 });
  }
  return NextResponse.json({ progress: updated });
}
