import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { courses } from "@/db/schema";
import { requireInstructor } from "@/lib/auth";
import { adminCourseSchema } from "@/lib/validation";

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
  const auth = await requireInstructor("classes");
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = adminCourseSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const db = getDb();
  const [created] = await db
    .insert(courses)
    .values({
      slug: slugify(parsed.data.title),
      title: parsed.data.title,
      level: parsed.data.level,
      mode: parsed.data.mode,
      durationWeeks: parsed.data.durationWeeks,
      feeInr: parsed.data.feeInr,
      summary: parsed.data.summary,
      highlights: parsed.data.highlights,
      isActive: parsed.data.isActive,
    })
    .returning();

  return NextResponse.json({ course: created }, { status: 201 });
}
