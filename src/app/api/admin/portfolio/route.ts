import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { portfolioItems } from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import { adminCreatePortfolioSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await requireInstructor("portfolio");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = adminCreatePortfolioSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const db = getDb();
  const [created] = await db
    .insert(portfolioItems)
    .values({
      title: parsed.data.title,
      category: parsed.data.category,
      imageUrl: parsed.data.imageUrl,
      cloudinaryPublicId: parsed.data.cloudinaryPublicId || null,
      stitchHours: parsed.data.stitchHours,
      craftNotes: parsed.data.craftNotes,
      isFeatured: parsed.data.isFeatured,
    })
    .returning();

  return NextResponse.json({ item: created }, { status: 201 });
}
