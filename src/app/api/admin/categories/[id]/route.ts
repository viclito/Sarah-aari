import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { materials, portfolioItems, studioCategories } from "@/db/schema";
import { hasAdminPermission, requireInstructor } from "@/lib/auth";
import { adminCategorySchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const catId = Number(id);
  if (!Number.isInteger(catId) || catId <= 0) {
    return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
  }

  const parsed = adminCategorySchema.pick({ name: true }).safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const db = getDb();
  const [existing] = await db
    .select()
    .from(studioCategories)
    .where(eq(studioCategories.id, catId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 });
  }
  const requiredPerm = existing.scope === "portfolio" ? "portfolio" : "orders";
  if (!hasAdminPermission(auth.user, requiredPerm)) {
    return NextResponse.json({ error: "Insufficient admin permissions" }, { status: 403 });
  }

  const [updated] = await db
    .update(studioCategories)
    .set({ name: parsed.data.name })
    .where(eq(studioCategories.id, catId))
    .returning();

  if (existing.name !== parsed.data.name) {
    if (existing.scope === "portfolio") {
      await db
        .update(portfolioItems)
        .set({ category: parsed.data.name })
        .where(eq(portfolioItems.category, existing.name));
    } else {
      await db
        .update(materials)
        .set({ category: parsed.data.name })
        .where(eq(materials.category, existing.name));
    }
  }

  return NextResponse.json({ category: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const catId = Number(id);
  if (!Number.isInteger(catId) || catId <= 0) {
    return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
  }

  const db = getDb();
  const [existing] = await db
    .select()
    .from(studioCategories)
    .where(eq(studioCategories.id, catId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 });
  }
  const requiredPerm = existing.scope === "portfolio" ? "portfolio" : "orders";
  if (!hasAdminPermission(auth.user, requiredPerm)) {
    return NextResponse.json({ error: "Insufficient admin permissions" }, { status: 403 });
  }

  const [deleted] = await db
    .delete(studioCategories)
    .where(eq(studioCategories.id, catId))
    .returning({ id: studioCategories.id });

  return NextResponse.json({ deletedId: deleted.id });
}
