import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { setOAuthStateCookie } from "@/lib/auth";

export async function GET(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json(
      { error: "GOOGLE_CLIENT_ID is not configured." },
      { status: 500 }
    );
  }

  const reqUrl = new URL(request.url);
  const rawIntent = reqUrl.searchParams.get("intent");
  const intent = rawIntent === "shop" ? "shop" : "portal";
  const origin = process.env.NEXT_PUBLIC_APP_URL || reqUrl.origin;
  const redirectUri = `${origin.replace(/\/$/, "")}/api/auth/google/callback`;
  const state = crypto.randomBytes(24).toString("hex");
  await setOAuthStateCookie(state, intent);

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  return NextResponse.redirect(authUrl.toString());
}
