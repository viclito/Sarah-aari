import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { emailVerifications, users } from "@/db/schema";
import { hashOtp, hashPassword } from "@/lib/auth";
import { sendCustomerOtpEmail } from "@/lib/email";
import { customerSendOtpSchema } from "@/lib/validation";

const OTP_TTL_MS = 10 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = customerSendOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid sign-up details." },
        { status: 400 }
      );
    }

    const { fullName, email, phone, password } = parsed.data;
    const db = getDb();

    const [existing] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${email}`)
      .limit(1);

    if (existing && existing.emailVerified && existing.passwordHash) {
      return NextResponse.json(
        { error: "An account already exists with this email. Please sign in instead." },
        { status: 409 }
      );
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashOtp(email, otp);
    const passwordHash = hashPassword(password);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await db
      .update(emailVerifications)
      .set({ consumedAt: new Date() })
      .where(
        and(
          sql`lower(${emailVerifications.email}) = ${email}`,
          eq(emailVerifications.purpose, "customer_signup"),
          isNull(emailVerifications.consumedAt)
        )
      );

    const [created] = await db
      .insert(emailVerifications)
      .values({
        email,
        purpose: "customer_signup",
        otpHash,
        fullName,
        phone,
        passwordHash,
        expiresAt,
      })
      .returning({ id: emailVerifications.id });

    const delivery = await sendCustomerOtpEmail({
      to: email,
      fullName,
      otp,
    });

    if (!delivery.sent) {
      await db
        .update(emailVerifications)
        .set({ consumedAt: new Date() })
        .where(eq(emailVerifications.id, created.id));
      return NextResponse.json(
        { error: delivery.reason || "Could not send verification email." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      email,
      expiresInSeconds: 600,
      message: `Verification code sent to ${email}.`,
    });
  } catch (err) {
    console.error("Send customer OTP error:", err);
    return NextResponse.json(
      { error: "Failed to send verification code. Please try again." },
      { status: 500 }
    );
  }
}
