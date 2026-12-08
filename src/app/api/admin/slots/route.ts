import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { studioSlots } from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import { adminSlotSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await requireInstructor("registrations");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = adminSlotSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const db = getDb();
  const [created] = await db
    .insert(studioSlots)
    .values({
      label: parsed.data.label,
      timeRange: parsed.data.timeRange,
      dayGroup: parsed.data.dayGroup,
      isActive: parsed.data.isActive,
      sortOrder: 99,
    })
    .returning();

  return NextResponse.json({ slot: created }, { status: 201 });
}
