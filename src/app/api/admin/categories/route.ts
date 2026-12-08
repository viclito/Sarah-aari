import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { studioCategories } from "@/db/schema";
import { hasAdminPermission, requireInstructor } from "@/lib/auth";
import { adminCategorySchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await requireInstructor();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = adminCategorySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }
  const requiredPerm = parsed.data.scope === "portfolio" ? "portfolio" : "orders";
  if (!hasAdminPermission(auth.user, requiredPerm)) {
    return NextResponse.json({ error: "Insufficient admin permissions" }, { status: 403 });
  }

  const db = getDb();
  const existing = await db
    .select({ id: studioCategories.id })
    .from(studioCategories)
    .where(
      and(
        eq(studioCategories.scope, parsed.data.scope),
        eq(studioCategories.name, parsed.data.name)
      )
    )
    .limit(1);

  if (existing[0]) {
    return NextResponse.json({ error: "Category already exists" }, { status: 409 });
  }

  const [created] = await db
    .insert(studioCategories)
    .values({
      scope: parsed.data.scope,
      name: parsed.data.name,
      sortOrder: 99,
    })
    .returning();

  return NextResponse.json({ category: created }, { status: 201 });
}
