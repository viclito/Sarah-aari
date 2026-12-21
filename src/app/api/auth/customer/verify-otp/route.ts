import { NextResponse } from "next/server";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { emailVerifications, orders, users } from "@/db/schema";
import { setSessionCookie, verifyOtpHash } from "@/lib/auth";
import { customerVerifyOtpSchema } from "@/lib/validation";

const MAX_ATTEMPTS = 5;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = customerVerifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid verification code." },
        { status: 400 }
      );
    }

    const { email, otp } = parsed.data;
    const db = getDb();

    const [record] = await db
      .select()
      .from(emailVerifications)
      .where(
        and(
          sql`lower(${emailVerifications.email}) = ${email}`,
          eq(emailVerifications.purpose, "customer_signup"),
          isNull(emailVerifications.consumedAt)
        )
      )
      .orderBy(desc(emailVerifications.createdAt))
      .limit(1);

    if (!record) {
      return NextResponse.json(
        { error: "No pending verification code found. Request a new code." },
        { status: 400 }
      );
    }

    if (record.expiresAt.getTime() < Date.now()) {
      return NextResponse.json(
        { error: "Verification code expired. Please request a new code." },
        { status: 400 }
      );
    }

    if (record.attempts >= MAX_ATTEMPTS) {
      return NextResponse.json(
        { error: "Too many incorrect attempts. Please request a new code." },
        { status: 429 }
      );
    }

    if (!verifyOtpHash(email, otp, record.otpHash)) {
      await db
        .update(emailVerifications)
        .set({ attempts: record.attempts + 1 })
        .where(eq(emailVerifications.id, record.id));
      const remaining = Math.max(0, MAX_ATTEMPTS - (record.attempts + 1));
      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `Incorrect code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
              : "Too many incorrect attempts. Please request a new code.",
        },
        { status: 400 }
      );
    }

    await db
      .update(emailVerifications)
      .set({ consumedAt: new Date() })
      .where(eq(emailVerifications.id, record.id));

    const [existingUser] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${email}`)
      .limit(1);

    let userRecord = existingUser;
    if (!userRecord) {
      const [inserted] = await db
        .insert(users)
        .values({
          email,
          fullName: record.fullName,
          phone: record.phone ?? null,
          passwordHash: record.passwordHash,
          emailVerified: true,
          role: "customer",
          adminStatus: "none",
          adminPermissions: [],
        })
        .returning();
      userRecord = inserted;
    } else {
      const [updated] = await db
        .update(users)
        .set({
          fullName: userRecord.fullName || record.fullName,
          phone: userRecord.phone || record.phone || null,
          passwordHash: record.passwordHash,
          emailVerified: true,
        })
        .where(eq(users.id, userRecord.id))
        .returning();
      userRecord = updated;
    }

    // Link any previous guest store orders placed with this verified email
    await db
      .update(orders)
      .set({ userId: userRecord.id })
      .where(and(sql`lower(${orders.email}) = ${email}`, isNull(orders.userId)));

    await setSessionCookie(userRecord.id, userRecord.role);

    return NextResponse.json({
      ok: true,
      user: {
        id: userRecord.id,
        email: userRecord.email,
        fullName: userRecord.fullName,
        phone: userRecord.phone,
        role: userRecord.role,
      },
    });
  } catch (err) {
    console.error("Verify customer OTP error:", err);
    return NextResponse.json(
      { error: "Failed to verify code. Please try again." },
      { status: 500 }
    );
  }
}
