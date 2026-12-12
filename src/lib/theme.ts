import { eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { studioSettings } from "@/db/schema";
import {
  CHRISTMAS_MODES,
  DEFAULT_CHRISTMAS_MODE,
  DEFAULT_FESTIVAL_MODE,
  DEFAULT_STUDIO_THEME,
  FESTIVAL_META,
  FESTIVAL_MODES,
  isEnabledFestivalMode,
  isValidChristmasMode,
  isValidFestivalMode,
  isValidMonthDay,
  isValidStudioTheme,
  resolveActiveFestival,
  resolveIsChristmasActive,
  resolveThemedImage,
  STUDIO_THEMES,
  type ActiveFestivalKey,
  type ChristmasModeSetting,
  type FestivalModeSetting,
  type StudioThemeKey,
} from "@/lib/theme-shared";

export {
  CHRISTMAS_MODES,
  DEFAULT_CHRISTMAS_MODE,
  DEFAULT_FESTIVAL_MODE,
  DEFAULT_STUDIO_THEME,
  FESTIVAL_META,
  FESTIVAL_MODES,
  isEnabledFestivalMode,
  isValidChristmasMode,
  isValidFestivalMode,
  isValidMonthDay,
  isValidStudioTheme,
  resolveActiveFestival,
  resolveIsChristmasActive,
  resolveThemedImage,
  STUDIO_THEMES,
  type ActiveFestivalKey,
  type ChristmasModeSetting,
  type FestivalModeSetting,
  type StudioThemeKey,
};

async function getSettingValue(key: string): Promise<string | null> {
  try {
    const db = getDb();
    const [row] = await db
      .select({ value: studioSettings.value })
      .from(studioSettings)
      .where(eq(studioSettings.key, key))
      .limit(1);
    return row?.value ?? null;
  } catch {
    return null;
  }
}

async function upsertSettingValue(key: string, value: string): Promise<void> {
  const db = getDb();
  const [existing] = await db
    .select({ id: studioSettings.id })
    .from(studioSettings)
    .where(eq(studioSettings.key, key))
    .limit(1);

  if (existing) {
    await db
      .update(studioSettings)
      .set({ value, updatedAt: new Date() })
      .where(eq(studioSettings.id, existing.id));
  } else {
    await db.insert(studioSettings).values({ key, value });
  }
}

export interface StudioVisualSettings {
  theme: StudioThemeKey;
  effectiveTheme: StudioThemeKey;
  festivalMode: FestivalModeSetting;
  activeFestival: ActiveFestivalKey;
  anniversaryDate: string | null;
  festivalAutoTheme: boolean;
}

export async function getStudioVisualSettings(): Promise<StudioVisualSettings> {
  try {
    const db = getDb();
    const rows = await db
      .select({ key: studioSettings.key, value: studioSettings.value })
      .from(studioSettings)
      .where(
        inArray(studioSettings.key, [
          "theme",
          "festival_mode",
          "christmas_mode",
          "anniversary_date",
          "festival_auto_theme",
        ])
      );

    const map = new Map(rows.map((r) => [r.key, r.value]));
    const rawTheme = map.get("theme");
    const theme: StudioThemeKey = isValidStudioTheme(rawTheme) ? rawTheme : DEFAULT_STUDIO_THEME;

    let festivalMode: FestivalModeSetting = DEFAULT_FESTIVAL_MODE;
    const rawFestival = map.get("festival_mode");
    if (isValidFestivalMode(rawFestival) && isEnabledFestivalMode(rawFestival)) {
      festivalMode = rawFestival;
    } else {
      const legacyChristmas = map.get("christmas_mode");
      if (legacyChristmas === "on") festivalMode = "christmas";
      else if (legacyChristmas === "off") festivalMode = "off";
    }

    const rawAnniv = map.get("anniversary_date");
    const anniversaryDate = isValidMonthDay(rawAnniv) ? rawAnniv : null;
    const festivalAutoTheme = map.get("festival_auto_theme") === "true";

    const activeFestival = resolveActiveFestival(festivalMode, new Date(), anniversaryDate);
    const effectiveTheme =
      festivalAutoTheme && activeFestival !== "none"
        ? FESTIVAL_META[activeFestival].recommendedTheme
        : theme;

    return {
      theme,
      effectiveTheme,
      festivalMode,
      activeFestival,
      anniversaryDate,
      festivalAutoTheme,
    };
  } catch {
    const activeFestival = resolveActiveFestival(DEFAULT_FESTIVAL_MODE);
    return {
      theme: DEFAULT_STUDIO_THEME,
      effectiveTheme: DEFAULT_STUDIO_THEME,
      festivalMode: DEFAULT_FESTIVAL_MODE,
      activeFestival,
      anniversaryDate: null,
      festivalAutoTheme: false,
    };
  }
}

export async function getStudioTheme(): Promise<StudioThemeKey> {
  const settings = await getStudioVisualSettings();
  return settings.effectiveTheme;
}

export async function setStudioTheme(theme: StudioThemeKey): Promise<StudioThemeKey> {
  await upsertSettingValue("theme", theme);
  return theme;
}

export async function getChristmasMode(): Promise<ChristmasModeSetting> {
  const mode = await getSettingValue("christmas_mode");
  return isValidChristmasMode(mode) ? mode : DEFAULT_CHRISTMAS_MODE;
}

export async function setChristmasMode(
  mode: ChristmasModeSetting
): Promise<ChristmasModeSetting> {
  await upsertSettingValue("christmas_mode", mode);
  if (mode === "on") await upsertSettingValue("festival_mode", "christmas");
  else if (mode === "off") await upsertSettingValue("festival_mode", "off");
  else await upsertSettingValue("festival_mode", "auto");
  return mode;
}

export async function setFestivalMode(
  mode: FestivalModeSetting
): Promise<FestivalModeSetting> {
  await upsertSettingValue("festival_mode", mode);
  if (mode === "christmas") await upsertSettingValue("christmas_mode", "on");
  else if (mode === "off") await upsertSettingValue("christmas_mode", "off");
  else if (mode === "auto") await upsertSettingValue("christmas_mode", "auto");
  return mode;
}

export async function setAnniversaryDate(mmDd: string | null): Promise<string | null> {
  await upsertSettingValue("anniversary_date", mmDd ?? "");
  return mmDd;
}

export async function setFestivalAutoTheme(enabled: boolean): Promise<boolean> {
  await upsertSettingValue("festival_auto_theme", enabled ? "true" : "false");
  return enabled;
}
