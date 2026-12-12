import { NextResponse } from "next/server";
import { requireInstructor } from "@/lib/auth";
import {
  getStudioVisualSettings,
  isEnabledFestivalMode,
  isValidChristmasMode,
  isValidFestivalMode,
  isValidMonthDay,
  isValidStudioTheme,
  setAnniversaryDate,
  setChristmasMode,
  setFestivalAutoTheme,
  setFestivalMode,
  setStudioTheme,
} from "@/lib/theme";

export async function GET() {
  const s = await getStudioVisualSettings();
  return NextResponse.json({
    ...s,
    christmasMode:
      s.festivalMode === "off"
        ? "off"
        : s.festivalMode === "christmas"
        ? "on"
        : "auto",
    isChristmasActive: s.activeFestival === "christmas",
  });
}

export async function PATCH(request: Request) {
  const auth = await requireInstructor();
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => ({}));
  const hasTheme = body?.theme !== undefined;
  const hasFestivalMode = body?.festivalMode !== undefined;
  const hasChristmas = body?.christmasMode !== undefined;
  const hasAnniv = body?.anniversaryDate !== undefined;
  const hasAutoTheme = body?.festivalAutoTheme !== undefined;

  if (!hasTheme && !hasFestivalMode && !hasChristmas && !hasAnniv && !hasAutoTheme) {
    return NextResponse.json(
      { error: "Provide theme, festivalMode, anniversaryDate, or festivalAutoTheme." },
      { status: 400 }
    );
  }

  if (hasTheme && !isValidStudioTheme(body.theme)) {
    return NextResponse.json(
      { error: "Invalid theme. Choose red, yellow, or green." },
      { status: 400 }
    );
  }

  if (hasFestivalMode && (!isValidFestivalMode(body.festivalMode) || !isEnabledFestivalMode(body.festivalMode))) {
    return NextResponse.json(
      { error: "Only Christmas, Pongal, Auto Calendar, and Off are currently enabled." },
      { status: 400 }
    );
  }

  if (hasChristmas && !isValidChristmasMode(body.christmasMode)) {
    return NextResponse.json(
      { error: "Invalid christmasMode. Choose auto, on, or off." },
      { status: 400 }
    );
  }

  if (hasAnniv && body.anniversaryDate !== "" && body.anniversaryDate !== null && !isValidMonthDay(body.anniversaryDate)) {
    return NextResponse.json(
      { error: "Anniversary date must be MM-DD (e.g., 03-08)." },
      { status: 400 }
    );
  }

  if (hasAutoTheme && typeof body.festivalAutoTheme !== "boolean") {
    return NextResponse.json(
      { error: "festivalAutoTheme must be a boolean." },
      { status: 400 }
    );
  }

  if (hasTheme) await setStudioTheme(body.theme);
  if (hasFestivalMode) await setFestivalMode(body.festivalMode);
  else if (hasChristmas) await setChristmasMode(body.christmasMode);
  if (hasAnniv) await setAnniversaryDate(body.anniversaryDate ? String(body.anniversaryDate) : null);
  if (hasAutoTheme) await setFestivalAutoTheme(body.festivalAutoTheme);

  const next = await getStudioVisualSettings();
  return NextResponse.json({
    ...next,
    christmasMode:
      next.festivalMode === "off"
        ? "off"
        : next.festivalMode === "christmas"
        ? "on"
        : "auto",
    isChristmasActive: next.activeFestival === "christmas",
  });
}
