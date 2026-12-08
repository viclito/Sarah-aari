import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { materials, orderItems } from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import { adminUpdateMaterialSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("orders");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const materialId = Number(id);
  if (!Number.isInteger(materialId) || materialId <= 0) {
    return NextResponse.json({ error: "Invalid material ID" }, { status: 400 });
  }

  const parsed = adminUpdateMaterialSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const db = getDb();
  const [updated] = await db
    .update(materials)
    .set(parsed.data)
    .where(eq(materials.id, materialId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Material not found" }, { status: 404 });
  }
  return NextResponse.json({ material: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("orders");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const materialId = Number(id);
  if (!Number.isInteger(materialId) || materialId <= 0) {
    return NextResponse.json({ error: "Invalid material ID" }, { status: 400 });
  }

  const db = getDb();
  const linkedOrder = await db
    .select({ id: orderItems.id })
    .from(orderItems)
    .where(eq(orderItems.materialId, materialId))
    .limit(1);

  if (linkedOrder[0]) {
    return NextResponse.json(
      {
        error:
          "Cannot delete an item that appears in existing customer orders. Set stock to 0 instead.",
      },
      { status: 409 }
    );
  }

  const [deleted] = await db
    .delete(materials)
    .where(eq(materials.id, materialId))
    .returning({ id: materials.id });

  if (!deleted) {
    return NextResponse.json({ error: "Material not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
