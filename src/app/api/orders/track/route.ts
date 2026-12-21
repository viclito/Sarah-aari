import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { orderItems, orders } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawCode = (url.searchParams.get("code") || "").trim().toUpperCase();
  const rawPhone = (url.searchParams.get("phone") || "").replace(/\D/g, "");

  if (!rawCode) {
    return NextResponse.json({ error: "Order code is required." }, { status: 400 });
  }

  const db = getDb();
  const [order] = await db
    .select()
    .from(orders)
    .where(sql`upper(${orders.orderCode}) = ${rawCode}`)
    .limit(1);

  if (!order) {
    return NextResponse.json(
      { error: "No order found matching that Order ID." },
      { status: 404 }
    );
  }

  const sessionUser = await getSessionUser();
  const ownsBySession = Boolean(
    sessionUser &&
      (order.userId === sessionUser.id ||
        (order.email && order.email.trim().toLowerCase() === sessionUser.email.trim().toLowerCase()))
  );

  if (!ownsBySession) {
    const orderDigits = order.whatsappPhone.replace(/\D/g, "");
    const phoneMatch =
      rawPhone.length >= 4 &&
      (orderDigits.endsWith(rawPhone.slice(-4)) &&
        (rawPhone.length === 4 || orderDigits.includes(rawPhone) || rawPhone.includes(orderDigits)));

    if (!phoneMatch) {
      return NextResponse.json(
        { error: "Enter the last 4 digits (or full WhatsApp number) used for this order." },
        { status: 403 }
      );
    }
  }

  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id));

  return NextResponse.json({
    order: {
      orderCode: order.orderCode,
      customerName: order.customerName,
      pincode: order.pincode,
      shippingAddress: ownsBySession ? order.shippingAddress : null,
      shippingInr: order.shippingInr,
      totalInr: order.totalInr,
      courierStatus: order.courierStatus,
      courierPartner: order.courierPartner,
      trackingNumber: order.trackingNumber,
      trackingUrl: order.trackingUrl,
      createdAt: order.createdAt,
    },
    items,
  });
}
