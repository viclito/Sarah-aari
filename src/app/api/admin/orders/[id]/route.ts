import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import { adminUpdateOrderSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireInstructor("orders");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
  }

  const parsed = adminUpdateOrderSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const db = getDb();
  const [updated] = await db
    .update(orders)
    .set({
      courierStatus: parsed.data.courierStatus,
      courierPartner: parsed.data.courierPartner !== undefined ? parsed.data.courierPartner || null : undefined,
      trackingNumber: parsed.data.trackingNumber !== undefined ? parsed.data.trackingNumber || null : undefined,
      trackingUrl: parsed.data.trackingUrl !== undefined ? parsed.data.trackingUrl || null : undefined,
    })
    .where(eq(orders.id, orderId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  return NextResponse.json({ order: updated });
}
