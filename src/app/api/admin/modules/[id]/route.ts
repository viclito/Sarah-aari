import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { curriculumModules } from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import { adminModuleSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("classes");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const modId = Number(id);
  if (!Number.isInteger(modId) || modId <= 0) {
    return NextResponse.json({ error: "Invalid module ID" }, { status: 400 });
  }

  const parsed = adminModuleSchema.partial().safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const db = getDb();
  const [updated] = await db
    .update(curriculumModules)
    .set({
      ...parsed.data,
      youtubeTutorialUrl:
        parsed.data.youtubeTutorialUrl !== undefined
          ? parsed.data.youtubeTutorialUrl || null
          : undefined,
    })
    .where(eq(curriculumModules.id, modId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Module not found" }, { status: 404 });
  }

  return NextResponse.json({ module: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("classes");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const modId = Number(id);
  if (!Number.isInteger(modId) || modId <= 0) {
    return NextResponse.json({ error: "Invalid module ID" }, { status: 400 });
  }

  const db = getDb();
  const [deleted] = await db
    .delete(curriculumModules)
    .where(eq(curriculumModules.id, modId))
    .returning({ id: curriculumModules.id });

  if (!deleted) {
    return NextResponse.json({ error: "Module not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
