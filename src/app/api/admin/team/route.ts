import { NextResponse } from "next/server";
import { asc, eq, ne, or } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { isSuperAdminEmail, requireSuperAdmin } from "@/lib/auth";
import { adminTeamInviteSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireSuperAdmin();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const db = getDb();
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      avatarUrl: users.avatarUrl,
      role: users.role,
      adminStatus: users.adminStatus,
      adminRoleName: users.adminRoleName,
      adminPermissions: users.adminPermissions,
      adminRequestNote: users.adminRequestNote,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(or(ne(users.role, "student"), ne(users.adminStatus, "none")))
    .orderBy(asc(users.id));

  return NextResponse.json({ members: rows });
}

export async function POST(request: Request) {
  const auth = await requireSuperAdmin();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = adminTeamInviteSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid admin details" },
      { status: 400 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  if (isSuperAdminEmail(email)) {
    return NextResponse.json(
      { error: "There is only one Super Admin account and it already has full access." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(users)
      .set({
        fullName: parsed.data.fullName || existing.fullName,
        role: "admin",
        adminStatus: "approved",
        adminRoleName: parsed.data.adminRoleName,
        adminPermissions: parsed.data.adminPermissions,
      })
      .where(eq(users.id, existing.id))
      .returning();
    return NextResponse.json({ member: updated });
  }

  const [created] = await db
    .insert(users)
    .values({
      googleSub: null,
      email,
      fullName: parsed.data.fullName || email.split("@")[0],
      role: "admin",
      adminStatus: "approved",
      adminRoleName: parsed.data.adminRoleName,
      adminPermissions: parsed.data.adminPermissions,
    })
    .returning();

  return NextResponse.json({ member: created }, { status: 201 });
}
