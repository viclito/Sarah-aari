import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { studentKitDispatches } from "@/db/schema";
import { getSessionUser, hasAdminPermission } from "@/lib/auth";
import { adminUpdateKitDispatchSchema } from "@/lib/validation";

async function requireKitAdmin() {
  const user = await getSessionUser();
  if (!user) {
    return { error: "Unauthorized" as const, status: 401 as const, user: null };
  }
  if (!hasAdminPermission(user, "orders") && !hasAdminPermission(user, "batches")) {
    return { error: "Insufficient permissions for kit dispatches." as const, status: 403 as const, user: null };
  }
  return { error: null, status: 200 as const, user };
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireKitAdmin();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const dispatchId = Number(id);
  if (!Number.isInteger(dispatchId) || dispatchId <= 0) {
    return NextResponse.json({ error: "Invalid dispatch ID." }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = adminUpdateKitDispatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [existing] = await db
    .select()
    .from(studentKitDispatches)
    .where(eq(studentKitDispatches.id, dispatchId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Kit dispatch not found." }, { status: 404 });
  }

  const d = parsed.data;
  const now = new Date();
  const dispatchedAt =
    d.dispatchStatus === "shipped" || d.dispatchStatus === "handed_over" || d.dispatchStatus === "delivered"
      ? existing.dispatchedAt ?? now
      : existing.dispatchedAt;
  const deliveredAt =
    d.dispatchStatus === "delivered" || d.dispatchStatus === "handed_over"
      ? existing.deliveredAt ?? now
      : null;

  const [updated] = await db
    .update(studentKitDispatches)
    .set({
      dispatchStatus: d.dispatchStatus,
      deliveryMode: d.deliveryMode ?? existing.deliveryMode,
      courierPartner: d.courierPartner !== undefined ? d.courierPartner || null : existing.courierPartner,
      trackingNumber: d.trackingNumber !== undefined ? d.trackingNumber || null : existing.trackingNumber,
      trackingUrl: d.trackingUrl !== undefined ? d.trackingUrl || null : existing.trackingUrl,
      kitNotes: d.kitNotes !== undefined ? d.kitNotes || null : existing.kitNotes,
      dispatchedAt,
      deliveredAt,
      updatedByName: auth.user!.fullName,
      updatedAt: now,
    })
    .where(eq(studentKitDispatches.id, dispatchId))
    .returning();

  return NextResponse.json({ kitDispatch: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireKitAdmin();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const dispatchId = Number(id);
  if (!Number.isInteger(dispatchId) || dispatchId <= 0) {
    return NextResponse.json({ error: "Invalid dispatch ID." }, { status: 400 });
  }

  const db = getDb();
  await db.delete(studentKitDispatches).where(eq(studentKitDispatches.id, dispatchId));
  return NextResponse.json({ ok: true });
}
