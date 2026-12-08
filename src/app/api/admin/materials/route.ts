import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { materials } from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import { adminCreateMaterialSchema } from "@/lib/validation";

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) +
    "-" +
    Math.floor(100 + Math.random() * 900)
  );
}

export async function POST(request: Request) {
  const auth = await requireInstructor("orders");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = adminCreateMaterialSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const db = getDb();
  const [created] = await db
    .insert(materials)
    .values({
      slug: slugify(parsed.data.name),
      name: parsed.data.name,
      category: parsed.data.category,
      priceInr: parsed.data.priceInr,
      compareAtInr: parsed.data.compareAtInr ?? null,
      stockQty: parsed.data.stockQty,
      imageUrl: parsed.data.imageUrl,
      description: parsed.data.description,
      courierWeightGrams: parsed.data.courierWeightGrams,
      isFeatured: parsed.data.isFeatured,
    })
    .returning();

  return NextResponse.json({ material: created }, { status: 201 });
}
