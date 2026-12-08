import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getSessionUser, isApprovedAdminUser, isSuperAdminUser } from "@/lib/auth";
import { sendStudioNotificationEmail } from "@/lib/email";
import { adminAccessRequestSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in with Google first" }, { status: 401 });
  }

  if (isSuperAdminUser(user) || isApprovedAdminUser(user)) {
    return NextResponse.json(
      { error: "Your account already has admin access" },
      { status: 400 }
    );
  }

  const parsed = adminAccessRequestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid request note" },
      { status: 400 }
    );
  }

  const db = getDb();
  const [updated] = await db
    .update(users)
    .set({
      adminStatus: "pending",
      adminRequestNote: parsed.data.note,
    })
    .where(eq(users.id, user.id))
    .returning();

  await sendStudioNotificationEmail({
    subject: `Admin Access Request from ${user.fullName} — Sarah Ann Aari`,
    heading: "New Studio Admin Access Request",
    lines: [
      { label: "Applicant", value: user.fullName },
      { label: "Google Email", value: user.email },
      { label: "Note", value: parsed.data.note },
    ],
  });

  return NextResponse.json({
    ok: true,
    adminStatus: updated.adminStatus,
  });
}
