import { NextResponse } from "next/server";
import { eq, or } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  consumeOAuthIntentCookie,
  consumeOAuthStateCookie,
  isApprovedAdminUser,
  isSuperAdminEmail,
  setSessionCookie,
} from "@/lib/auth";
import { ALL_ADMIN_PERMISSIONS } from "@/lib/roles";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");
  const origin = (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/$/, "");

  if (oauthError || !code) {
    return NextResponse.redirect(`${origin}/portal?authError=cancelled`);
  }

  const validState = await consumeOAuthStateCookie(state);
  const intent = await consumeOAuthIntentCookie();
  const failTarget = intent === "shop" ? "/account" : "/portal";
  if (!validState) {
    return NextResponse.redirect(`${origin}${failTarget}?authError=invalid_state`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/portal?authError=config_missing`);
  }

  try {
    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(`${origin}/portal?authError=token_exchange_failed`);
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(`${origin}/portal?authError=no_access_token`);
    }

    const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });

    if (!profileRes.ok) {
      return NextResponse.redirect(`${origin}/portal?authError=profile_failed`);
    }

    const profile = (await profileRes.json()) as {
      sub: string;
      email: string;
      name?: string;
      picture?: string;
    };

    const normalizedEmail = profile.email.trim().toLowerCase();
    const isSuper = isSuperAdminEmail(normalizedEmail);
    const db = getDb();

    const existing = await db
      .select()
      .from(users)
      .where(or(eq(users.googleSub, profile.sub), eq(users.email, normalizedEmail)))
      .limit(1);

    let userRecord = existing[0];
    if (!userRecord) {
      const [inserted] = await db
        .insert(users)
        .values({
          googleSub: profile.sub,
          email: normalizedEmail,
          fullName: profile.name || normalizedEmail.split("@")[0],
          avatarUrl: profile.picture ?? null,
          emailVerified: true,
          role: isSuper ? "super_admin" : intent === "shop" ? "customer" : "student",
          adminStatus: isSuper ? "approved" : "none",
          adminRoleName: isSuper ? "Super Admin" : null,
          adminPermissions: isSuper ? [...ALL_ADMIN_PERMISSIONS, "team"] : [],
        })
        .returning();
      userRecord = inserted;
    } else if (isSuper) {
      const [updated] = await db
        .update(users)
        .set({
          googleSub: profile.sub,
          fullName: profile.name || userRecord.fullName,
          avatarUrl: profile.picture ?? userRecord.avatarUrl,
          emailVerified: true,
          role: "super_admin",
          adminStatus: "approved",
          adminRoleName: "Super Admin",
          adminPermissions: [...ALL_ADMIN_PERMISSIONS, "team"],
        })
        .where(eq(users.id, userRecord.id))
        .returning();
      userRecord = updated;
    } else {
      const nextRole =
        userRecord.role === "super_admin"
          ? intent === "shop"
            ? "customer"
            : "student"
          : userRecord.role;
      const [updated] = await db
        .update(users)
        .set({
          googleSub: profile.sub,
          fullName: profile.name || userRecord.fullName,
          avatarUrl: profile.picture ?? userRecord.avatarUrl,
          emailVerified: true,
          role: nextRole,
        })
        .where(eq(users.id, userRecord.id))
        .returning();
      userRecord = updated;
    }

    await setSessionCookie(userRecord.id, userRecord.role);
    const destination = isApprovedAdminUser(userRecord)
      ? "/admin"
      : intent === "shop"
      ? "/account"
      : "/portal";
    return NextResponse.redirect(`${origin}${destination}`);
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return NextResponse.redirect(`${origin}/portal?authError=server_error`);
  }
}
