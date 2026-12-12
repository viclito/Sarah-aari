export type StudioThemeKey = "red" | "yellow" | "green";
export type ChristmasModeSetting = "auto" | "on" | "off";

export type ActiveFestivalKey =
  | "none"
  | "christmas"
  | "new_year"
  | "pongal"
  | "womens_day"
  | "tamil_new_year"
  | "bridal_season"
  | "diwali";

export type FestivalModeSetting =
  | "auto"
  | "off"
  | Exclude<ActiveFestivalKey, "none">;

export const DEFAULT_STUDIO_THEME: StudioThemeKey = "red";
export const DEFAULT_CHRISTMAS_MODE: ChristmasModeSetting = "auto";
export const DEFAULT_FESTIVAL_MODE: FestivalModeSetting = "auto";

export const STUDIO_THEMES: Array<{
  key: StudioThemeKey;
  label: string;
  swatch: string;
}> = [
  { key: "red", label: "Red", swatch: "#9E1C24" },
  { key: "yellow", label: "Yellow", swatch: "#FACC15" },
  { key: "green", label: "Green", swatch: "#0F5C4D" },
];

export const CHRISTMAS_MODES: Array<{
  key: ChristmasModeSetting;
  label: string;
}> = [
  { key: "auto", label: "Auto (Dec)" },
  { key: "on", label: "On" },
  { key: "off", label: "Off" },
];

export const FESTIVAL_META: Record<
  Exclude<ActiveFestivalKey, "none">,
  {
    key: Exclude<ActiveFestivalKey, "none">;
    label: string;
    shortLabel: string;
    toggleLabel: string;
    dateLabel: string;
    recommendedTheme: StudioThemeKey;
    ribbonText: string | null;
  }
> = {
  christmas: {
    key: "christmas",
    label: "Christmas",
    shortLabel: "Christmas",
    toggleLabel: "Christmas Snow",
    dateLabel: "Dec 1 – Dec 30",
    recommendedTheme: "red",
    ribbonText: null,
  },
  new_year: {
    key: "new_year",
    label: "New Year Celebration",
    shortLabel: "New Year",
    toggleLabel: "New Year Sparkles",
    dateLabel: "Dec 31 – Jan 2",
    recommendedTheme: "red",
    ribbonText: "Happy New Year · Craft Your Signature Stitch This Year",
  },
  pongal: {
    key: "pongal",
    label: "Pongal (Harvest & Kolam)",
    shortLabel: "Pongal",
    toggleLabel: "Pongal Decor",
    dateLabel: "Jan 13 – Jan 17",
    recommendedTheme: "yellow",
    ribbonText: null,
  },
  womens_day: {
    key: "womens_day",
    label: "Women's Day & Anniversary",
    shortLabel: "Women's Day",
    toggleLabel: "Floral Hoops",
    dateLabel: "Mar 8 + Custom",
    recommendedTheme: "red",
    ribbonText: "Celebrating Women Artisans · Sarah Ann Studio",
  },
  tamil_new_year: {
    key: "tamil_new_year",
    label: "Tamil New Year / Akshaya Tritiya",
    shortLabel: "Puthandu",
    toggleLabel: "Puthandu Garlands",
    dateLabel: "Apr 13 – Apr 15",
    recommendedTheme: "yellow",
    ribbonText: "Puthandu Vazthukal · Auspicious Beginnings in Aari",
  },
  bridal_season: {
    key: "bridal_season",
    label: "Bridal Season / Navratri",
    shortLabel: "Bridal Season",
    toggleLabel: "Zardosi Shimmer",
    dateLabel: "Aug 15 – Sep 30 / Navratri",
    recommendedTheme: "red",
    ribbonText: "Bridal Batch Open · Custom Maggam & Zardosi Tracks",
  },
  diwali: {
    key: "diwali",
    label: "Diwali / Deepavali",
    shortLabel: "Diwali",
    toggleLabel: "Diwali Diyas",
    dateLabel: "Oct/Nov Week",
    recommendedTheme: "yellow",
    ribbonText: "Happy Deepavali · Illuminated Festive Studio",
  },
};

export const ENABLED_FESTIVALS = new Set<Exclude<ActiveFestivalKey, "none">>([
  "christmas",
  "pongal",
]);

export function isFestivalEnabled(key: ActiveFestivalKey): boolean {
  return key !== "none" && ENABLED_FESTIVALS.has(key);
}

export const FESTIVAL_MODES: Array<{
  key: FestivalModeSetting;
  label: string;
  disabled?: boolean;
}> = [
  { key: "auto", label: "Auto Calendar" },
  { key: "christmas", label: "Christmas (Snow & Santa)" },
  { key: "pongal", label: "Pongal (Pot & Kolam)" },
  { key: "diwali", label: "Diwali (Diyas & Sky) — Disabled", disabled: true },
  { key: "tamil_new_year", label: "Tamil New Year (Garlands) — Disabled", disabled: true },
  { key: "new_year", label: "New Year (Confetti) — Disabled", disabled: true },
  { key: "bridal_season", label: "Bridal Season / Navratri — Disabled", disabled: true },
  { key: "womens_day", label: "Women's Day / Anniversary — Disabled", disabled: true },
  { key: "off", label: "Off" },
];

// Inclusive [startMonth, startDay, endMonth, endDay] lunar/fixed festival windows in IST
const DIWALI_WINDOWS_BY_YEAR: Record<number, readonly [number, number, number, number]> = {
  2025: [10, 18, 10, 23],
  2026: [11, 5, 11, 11],
  2027: [10, 26, 11, 1],
  2028: [10, 14, 10, 20],
  2029: [11, 2, 11, 8],
  2030: [10, 23, 10, 29],
  2031: [11, 11, 11, 17],
  2032: [10, 30, 11, 5],
};

const NAVRATRI_EXTRA_WINDOWS_BY_YEAR: Record<number, readonly [number, number, number, number]> = {
  2025: [9, 22, 10, 2],
  2026: [10, 11, 10, 20],
  2027: [9, 30, 10, 9],
  2028: [9, 19, 9, 28],
  2029: [10, 8, 10, 17],
  2030: [9, 27, 10, 6],
};

const AKSHAYA_TRITIYA_BY_YEAR: Record<number, readonly [number, number]> = {
  2026: [4, 19],
  2027: [5, 8],
  2028: [4, 26],
  2029: [4, 16],
  2030: [5, 5],
};

export function isValidStudioTheme(val: unknown): val is StudioThemeKey {
  return val === "red" || val === "yellow" || val === "green";
}

export function isValidChristmasMode(val: unknown): val is ChristmasModeSetting {
  return val === "auto" || val === "on" || val === "off";
}

export function isValidFestivalMode(val: unknown): val is FestivalModeSetting {
  return (
    val === "auto" ||
    val === "off" ||
    val === "christmas" ||
    val === "new_year" ||
    val === "pongal" ||
    val === "womens_day" ||
    val === "tamil_new_year" ||
    val === "bridal_season" ||
    val === "diwali"
  );
}

export function isEnabledFestivalMode(val: unknown): val is FestivalModeSetting {
  return val === "auto" || val === "off" || val === "christmas" || val === "pongal";
}

export function isValidMonthDay(val: unknown): val is string {
  if (typeof val !== "string" || !/^\d{2}-\d{2}$/.test(val)) return false;
  const [m, d] = val.split("-").map(Number);
  return m >= 1 && m <= 12 && d >= 1 && d <= 31;
}

function getIstYmd(now: Date = new Date()): { year: number; month: number; day: number } {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const year = Number(parts.find((p) => p.type === "year")?.value ?? now.getFullYear());
    const month = Number(parts.find((p) => p.type === "month")?.value ?? now.getMonth() + 1);
    const day = Number(parts.find((p) => p.type === "day")?.value ?? now.getDate());
    return { year, month, day };
  } catch {
    return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
  }
}

function isInMonthDayRange(
  month: number,
  day: number,
  startM: number,
  startD: number,
  endM: number,
  endD: number
): boolean {
  const cur = month * 100 + day;
  const s = startM * 100 + startD;
  const e = endM * 100 + endD;
  if (s <= e) return cur >= s && cur <= e;
  return cur >= s || cur <= e;
}

/**
 * Resolves the active seasonal festival for a given date in IST (or returns manual override).
 */
export function resolveActiveFestival(
  mode: FestivalModeSetting,
  now: Date = new Date(),
  customAnniversaryMmDd?: string | null
): ActiveFestivalKey {
  if (mode === "off") return "none";
  if (mode !== "auto") return isFestivalEnabled(mode) ? mode : "none";

  const { year, month, day } = getIstYmd(now);

  // 1. Custom anniversary date or Women's Day (Mar 8)
  if (isFestivalEnabled("womens_day")) {
    if (customAnniversaryMmDd && isValidMonthDay(customAnniversaryMmDd)) {
      const [cm, cd] = customAnniversaryMmDd.split("-").map(Number);
      if (month === cm && day === cd) return "womens_day";
    }
    if (month === 3 && day === 8) return "womens_day";
  }

  // 2. New Year Celebration (Dec 31 – Jan 2)
  if (isFestivalEnabled("new_year") && ((month === 12 && day === 31) || (month === 1 && day <= 2))) {
    return "new_year";
  }

  // 3. Christmas Snow & Santa (Dec 1 – Dec 30)
  if (isFestivalEnabled("christmas") && month === 12 && day <= 30) {
    return "christmas";
  }

  // 4. Pongal (Jan 13 – Jan 17)
  if (isFestivalEnabled("pongal") && month === 1 && day >= 13 && day <= 17) {
    return "pongal";
  }

  // 5. Tamil New Year / Puthandu (Apr 13 – Apr 15) + Akshaya Tritiya
  if (isFestivalEnabled("tamil_new_year")) {
    if (month === 4 && day >= 13 && day <= 15) {
      return "tamil_new_year";
    }
    const akshaya = AKSHAYA_TRITIYA_BY_YEAR[year];
    if (akshaya && month === akshaya[0] && Math.abs(day - akshaya[1]) <= 1) {
      return "tamil_new_year";
    }
  }

  // 6. Diwali / Deepavali week
  if (isFestivalEnabled("diwali")) {
    const diwali = DIWALI_WINDOWS_BY_YEAR[year];
    if (diwali && isInMonthDayRange(month, day, ...diwali)) {
      return "diwali";
    }
  }

  // 7. Bridal Wedding Season (Aug 15 – Sep 30) or Navratri lunar window
  if (isFestivalEnabled("bridal_season")) {
    if (isInMonthDayRange(month, day, 8, 15, 9, 30)) {
      return "bridal_season";
    }
    const navratri = NAVRATRI_EXTRA_WINDOWS_BY_YEAR[year];
    if (navratri && isInMonthDayRange(month, day, ...navratri)) {
      return "bridal_season";
    }
  }

  return "none";
}

export function isChristmasSeason(now: Date = new Date()): boolean {
  return resolveActiveFestival("auto", now) === "christmas";
}

export function resolveIsChristmasActive(
  mode: ChristmasModeSetting,
  now: Date = new Date()
): boolean {
  if (mode === "on") return true;
  if (mode === "off") return false;
  return resolveActiveFestival("auto", now) === "christmas";
}

const THEMED_SHOWCASE_FILES: Record<StudioThemeKey, Set<string>> = {
  red: new Set([
    "hero-bridal-aari.jpg",
    "kit-starter.jpg",
    "portfolio-cutwork.jpg",
    "portfolio-peacock.jpg",
    "portfolio-student-doli.jpg",
    "portfolio-student-jaal.jpg",
    "portfolio-zardosi.jpg",
  ]),
  yellow: new Set([
    "hero-bridal-aari.jpg",
    "kit-starter.jpg",
    "portfolio-cutwork.jpg",
    "portfolio-peacock.jpg",
    "portfolio-student-doli.jpg",
    "portfolio-student-jaal.jpg",
  ]),
  green: new Set(),
};

/**
 * Resolves static storefront/portal Aari showcase image paths to the matching
 * theme backdrop edition (`red`, `yellow`, or the original `green` studio photography).
 * Custom uploaded URLs pass through unchanged.
 */
export function resolveThemedImage(src: string, theme: StudioThemeKey): string {
  if (!src) return resolveThemedImage("/images/portfolio-peacock.jpg", theme);
  if (theme === "green") return src;
  if (!src.startsWith("/images/")) return src;
  const filename = src.slice("/images/".length);
  if (THEMED_SHOWCASE_FILES[theme].has(filename)) {
    return `/images/themes/${theme}/${filename}`;
  }
  return src;
}
