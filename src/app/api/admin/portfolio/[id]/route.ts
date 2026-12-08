import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { portfolioItems } from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import { adminUpdatePortfolioSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("portfolio");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const itemId = Number(id);
  if (!Number.isInteger(itemId) || itemId <= 0) {
    return NextResponse.json({ error: "Invalid portfolio ID" }, { status: 400 });
  }

  const parsed = adminUpdatePortfolioSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid portfolio fields" },
      { status: 400 }
    );
  }

  const db = getDb();
  const patch: Partial<typeof portfolioItems.$inferInsert> = {};
  if (parsed.data.title !== undefined) patch.title = parsed.data.title;
  if (parsed.data.category !== undefined) patch.category = parsed.data.category;
  if (parsed.data.imageUrl !== undefined) patch.imageUrl = parsed.data.imageUrl;
  if (parsed.data.cloudinaryPublicId !== undefined) {
    patch.cloudinaryPublicId = parsed.data.cloudinaryPublicId || null;
  }
  if (parsed.data.stitchHours !== undefined) patch.stitchHours = parsed.data.stitchHours;
  if (parsed.data.craftNotes !== undefined) patch.craftNotes = parsed.data.craftNotes;
  if (parsed.data.isFeatured !== undefined) patch.isFeatured = parsed.data.isFeatured;

  const [updated] = await db
    .update(portfolioItems)
    .set(patch)
    .where(eq(portfolioItems.id, itemId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Portfolio item not found" }, { status: 404 });
  }

  return NextResponse.json({ item: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("portfolio");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const itemId = Number(id);
  if (!Number.isInteger(itemId) || itemId <= 0) {
    return NextResponse.json({ error: "Invalid portfolio ID" }, { status: 400 });
  }

  const db = getDb();
  const [deleted] = await db
    .delete(portfolioItems)
    .where(eq(portfolioItems.id, itemId))
    .returning({ id: portfolioItems.id });

  if (!deleted) {
    return NextResponse.json({ error: "Portfolio item not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
