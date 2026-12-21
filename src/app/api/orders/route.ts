import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { materials, orderItems, orders, users } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { sendStudioNotificationEmail } from "@/lib/email";
import { createOrderSchema } from "@/lib/validation";
import { buildOrderWhatsAppUrl } from "@/lib/whatsapp";

const FREE_SHIPPING_THRESHOLD_INR = 1999;
const FLAT_COURIER_INR = 120;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order details" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const db = getDb();
    const sessionUser = await getSessionUser();

    const mergedByMaterial = new Map<number, number>();
    for (const reqItem of data.items) {
      mergedByMaterial.set(
        reqItem.materialId,
        (mergedByMaterial.get(reqItem.materialId) ?? 0) + reqItem.quantity
      );
    }

    const materialIds = Array.from(mergedByMaterial.keys());
    const dbMaterials = await db
      .select()
      .from(materials)
      .where(inArray(materials.id, materialIds));

    const materialMap = new Map(dbMaterials.map((m) => [m.id, m]));
    let subtotalInr = 0;

    const lineItems: Array<{
      materialId: number;
      materialName: string;
      quantity: number;
      unitPriceInr: number;
    }> = [];

    for (const [materialId, quantity] of mergedByMaterial.entries()) {
      const mat = materialMap.get(materialId);
      if (!mat) {
        return NextResponse.json(
          { error: `Material item #${materialId} not found` },
          { status: 404 }
        );
      }
      if (mat.stockQty < quantity) {
        return NextResponse.json(
          { error: `Insufficient stock for ${mat.name} (${mat.stockQty} remaining)` },
          { status: 409 }
        );
      }
      subtotalInr += mat.priceInr * quantity;
      lineItems.push({
        materialId: mat.id,
        materialName: mat.name,
        quantity,
        unitPriceInr: mat.priceInr,
      });
    }

    const shippingInr = subtotalInr >= FREE_SHIPPING_THRESHOLD_INR ? 0 : FLAT_COURIER_INR;
    const totalInr = subtotalInr + shippingInr;
    const orderCode = `SAA-ORD-${crypto.randomInt(1000, 9999)}`;

    const reservedLines: Array<{ materialId: number; quantity: number }> = [];
    for (const line of lineItems) {
      const updated = await db
        .update(materials)
        .set({ stockQty: sql`${materials.stockQty} - ${line.quantity}` })
        .where(
          and(eq(materials.id, line.materialId), gte(materials.stockQty, line.quantity))
        )
        .returning({ id: materials.id });

      if (!updated[0]) {
        for (const prev of reservedLines) {
          await db
            .update(materials)
            .set({ stockQty: sql`${materials.stockQty} + ${prev.quantity}` })
            .where(eq(materials.id, prev.materialId));
        }
        return NextResponse.json(
          { error: `Stock conflict while reserving ${line.materialName}` },
          { status: 409 }
        );
      }
      reservedLines.push({ materialId: line.materialId, quantity: line.quantity });
    }

    const [createdOrder] = await db
      .insert(orders)
      .values({
        orderCode,
        userId: sessionUser?.id ?? null,
        customerName: data.customerName,
        whatsappPhone: data.whatsappPhone,
        email: data.email || sessionUser?.email || null,
        shippingAddress: data.shippingAddress,
        pincode: data.pincode,
        shippingInr,
        totalInr,
        courierStatus: "pending",
      })
      .returning();

    await db.insert(orderItems).values(
      lineItems.map((line) => ({
        orderId: createdOrder.id,
        materialId: line.materialId,
        materialName: line.materialName,
        quantity: line.quantity,
        unitPriceInr: line.unitPriceInr,
      }))
    );

    if (sessionUser) {
      await db
        .update(users)
        .set({
          phone: sessionUser.phone || data.whatsappPhone,
          shippingAddress: sessionUser.shippingAddress || data.shippingAddress,
          pincode: sessionUser.pincode || data.pincode,
        })
        .where(eq(users.id, sessionUser.id));
    }

    const itemsSummary = lineItems
      .map((item) => `${item.materialName} x${item.quantity}`)
      .join(", ");

    const whatsappUrl = buildOrderWhatsAppUrl({
      orderCode: createdOrder.orderCode,
      customerName: createdOrder.customerName,
      pincode: createdOrder.pincode,
      totalInr: createdOrder.totalInr,
      itemsSummary,
    });

    await sendStudioNotificationEmail({
      to: createdOrder.email,
      subject: `[${createdOrder.orderCode}] Material Order Received — Sarah Ann Aari`,
      heading: "Aari Material Order Confirmation",
      lines: [
        { label: "Order ID", value: createdOrder.orderCode },
        { label: "Customer", value: createdOrder.customerName },
        { label: "Items", value: itemsSummary },
        { label: "Courier Charge", value: shippingInr === 0 ? "FREE" : `Rs.${shippingInr}` },
        { label: "Total Amount", value: `Rs.${totalInr.toLocaleString("en-IN")}` },
        { label: "Pincode", value: createdOrder.pincode },
      ],
    });

    return NextResponse.json(
      { order: createdOrder, items: lineItems, whatsappUrl },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create order error:", err);
    return NextResponse.json({ error: "Failed to place material order" }, { status: 500 });
  }
}
