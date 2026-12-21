import { NextResponse } from "next/server";
import { and, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { orders, users } from "@/db/schema";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { customerLoginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = customerLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Enter your email and password." },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const db = getDb();

    const [user] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${email}`)
      .limit(1);

    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      if (user && user.googleSub && !user.passwordHash) {
        return NextResponse.json(
          { error: "This email uses Google Sign-In. Continue with Google or sign up with OTP to set a password." },
          { status: 401 }
        );
      }
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    if (!user.emailVerified) {
      return NextResponse.json(
        { error: "Your email is not verified yet. Complete OTP verification first." },
        { status: 403 }
      );
    }

    await db
      .update(orders)
      .set({ userId: user.id })
      .where(and(sql`lower(${orders.email}) = ${email}`, isNull(orders.userId)));

    await setSessionCookie(user.id, user.role);

    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Customer login error:", err);
    return NextResponse.json({ error: "Sign-in failed. Please try again." }, { status: 500 });
  }
}
