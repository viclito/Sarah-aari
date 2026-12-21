import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { enrollments, materials, studentKitDispatches } from "@/db/schema";
import { getSessionUser, hasAdminPermission } from "@/lib/auth";
import { adminCreateKitDispatchSchema } from "@/lib/validation";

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

export async function GET() {
  const auth = await requireKitAdmin();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const db = getDb();
  const rows = await db
    .select()
    .from(studentKitDispatches)
    .orderBy(desc(studentKitDispatches.createdAt));

  return NextResponse.json({ kitDispatches: rows });
}

export async function POST(request: Request) {
  const auth = await requireKitAdmin();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await request.json().catch(() => ({}));
  const parsed = adminCreateKitDispatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid kit dispatch details." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const db = getDb();

  const [enr] = await db
    .select()
    .from(enrollments)
    .where(eq(enrollments.id, data.enrollmentId))
    .limit(1);

  if (!enr) {
    return NextResponse.json({ error: "Student enrollment not found." }, { status: 404 });
  }

  let stockDeducted = false;
  if (data.deductStock && data.materialId) {
    const updatedMat = await db
      .update(materials)
      .set({ stockQty: sql`${materials.stockQty} - 1` })
      .where(and(eq(materials.id, data.materialId), gte(materials.stockQty, 1)))
      .returning({ id: materials.id });

    if (!updatedMat[0]) {
      return NextResponse.json(
        { error: "Selected store item is out of stock (0 remaining)." },
        { status: 409 }
      );
    }
    stockDeducted = true;
  }

  const dispatchCode = `SAA-KIT-${crypto.randomInt(1000, 9999)}`;
  const [created] = await db
    .insert(studentKitDispatches)
    .values({
      dispatchCode,
      enrollmentId: enr.id,
      batchId: enr.batchId,
      materialId: data.materialId ?? null,
      kitTitle: data.kitTitle,
      kitNotes: data.kitNotes || null,
      deliveryMode: data.deliveryMode,
      recipientName: enr.studentName,
      whatsappPhone: enr.whatsappPhone,
      shippingAddress: data.shippingAddress || enr.address || null,
      pincode: data.pincode || enr.pincode || null,
      dispatchStatus: "pending",
      stockDeducted,
      updatedByName: auth.user!.fullName,
    })
    .returning();

  return NextResponse.json({ kitDispatch: created }, { status: 201 });
}
