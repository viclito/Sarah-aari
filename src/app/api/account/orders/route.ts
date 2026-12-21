import { NextResponse } from "next/server";
import { desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { orderItems, orders } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const normalizedEmail = user.email.trim().toLowerCase();

  const userOrders = await db
    .select()
    .from(orders)
    .where(or(eq(orders.userId, user.id), sql`lower(${orders.email}) = ${normalizedEmail}`))
    .orderBy(desc(orders.createdAt));

  const orderIds = userOrders.map((o) => o.id);
  const itemRows =
    orderIds.length > 0
      ? await db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds))
      : [];

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      shippingAddress: user.shippingAddress,
      pincode: user.pincode,
      role: user.role,
      emailVerified: user.emailVerified,
    },
    orders: userOrders.map((ord) => ({
      ...ord,
      items: itemRows.filter((it) => it.orderId === ord.id),
    })),
  });
}
