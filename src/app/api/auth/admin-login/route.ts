import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { setSessionCookie } from "@/lib/auth";
import { ALL_ADMIN_PERMISSIONS } from "@/lib/roles";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

function hashEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export async function POST(request: Request) {
  if (process.env.ADMIN_TEST_LOGIN_DISABLED === "true") {
    return NextResponse.json(
      { error: "Test password login is disabled" },
      { status: 403 }
    );
  }

  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Enter username and password" },
      { status: 400 }
    );
  }

  const expectedUsername = process.env.ADMIN_TEST_USERNAME || "admin";
  const expectedPassword = process.env.ADMIN_TEST_PASSWORD || "admin123";

  const validUser = hashEqual(parsed.data.username, expectedUsername);
  const validPass = hashEqual(parsed.data.password, expectedPassword);

  if (!validUser || !validPass) {
    return NextResponse.json(
      { error: "Invalid username or password" },
      { status: 401 }
    );
  }

  const superEmail = (process.env.SUPER_ADMIN_EMAIL || "annalprincy22@gmail.com")
    .trim()
    .toLowerCase();
  const db = getDb();

  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, superEmail))
    .limit(1);

  let adminUser = existing;
  if (!adminUser) {
    const [inserted] = await db
      .insert(users)
      .values({
        googleSub: null,
        email: superEmail,
        fullName: "Sarah Ann Studio Admin",
        role: "super_admin",
        adminStatus: "approved",
        adminRoleName: "Super Admin",
        adminPermissions: [...ALL_ADMIN_PERMISSIONS, "team"],
      })
      .returning();
    adminUser = inserted;
  } else {
    const [updated] = await db
      .update(users)
      .set({
        role: "super_admin",
        adminStatus: "approved",
        adminRoleName: "Super Admin",
        adminPermissions: [...ALL_ADMIN_PERMISSIONS, "team"],
      })
      .where(eq(users.id, adminUser.id))
      .returning();
    adminUser = updated;
  }

  await setSessionCookie(adminUser.id, "super_admin");
  return NextResponse.json({ ok: true });
}
