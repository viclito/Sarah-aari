import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { isSuperAdminEmail, requireSuperAdmin } from "@/lib/auth";
import { adminTeamDecisionSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdmin();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const targetId = Number(id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  const parsed = adminTeamDecisionSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid action" },
      { status: 400 }
    );
  }

  const db = getDb();
  const [target] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (isSuperAdminEmail(target.email) || target.role === "super_admin") {
    return NextResponse.json(
      { error: "The Super Admin account cannot be modified or revoked." },
      { status: 400 }
    );
  }

  if (parsed.data.action === "approve") {
    if (!parsed.data.adminPermissions || parsed.data.adminPermissions.length === 0) {
      return NextResponse.json(
        { error: "Select at least one role permission before approving." },
        { status: 400 }
      );
    }
    const [updated] = await db
      .update(users)
      .set({
        role: "admin",
        adminStatus: "approved",
        adminRoleName: parsed.data.adminRoleName || "Studio Admin",
        adminPermissions: parsed.data.adminPermissions,
      })
      .where(eq(users.id, targetId))
      .returning();
    return NextResponse.json({ member: updated });
  }

  const nextStatus = parsed.data.action === "reject" ? "rejected" : "none";
  const [updated] = await db
    .update(users)
    .set({
      role: "student",
      adminStatus: nextStatus,
      adminRoleName: null,
      adminPermissions: [],
    })
    .where(eq(users.id, targetId))
    .returning();

  return NextResponse.json({ member: updated });
}
