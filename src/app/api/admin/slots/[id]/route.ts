import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { studioSlots } from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import { adminSlotSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("registrations");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const slotId = Number(id);
  if (!Number.isInteger(slotId) || slotId <= 0) {
    return NextResponse.json({ error: "Invalid slot ID" }, { status: 400 });
  }

  const parsed = adminSlotSchema.partial().safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const db = getDb();
  const [updated] = await db
    .update(studioSlots)
    .set(parsed.data)
    .where(eq(studioSlots.id, slotId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Slot not found" }, { status: 404 });
  }

  return NextResponse.json({ slot: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("registrations");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const slotId = Number(id);
  if (!Number.isInteger(slotId) || slotId <= 0) {
    return NextResponse.json({ error: "Invalid slot ID" }, { status: 400 });
  }

  const db = getDb();
  const [deleted] = await db
    .delete(studioSlots)
    .where(eq(studioSlots.id, slotId))
    .returning({ id: studioSlots.id });

  if (!deleted) {
    return NextResponse.json({ error: "Slot not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
