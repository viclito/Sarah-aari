export const WEEKDAY_CODES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export type WeekdayCode = (typeof WEEKDAY_CODES)[number];

const UTC_DAY_TO_CODE: readonly WeekdayCode[] = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
];

export function getStudioTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function toStudioIsoDate(input: Date | string): string {
  const dt = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(dt.getTime())) return getStudioTodayIso();
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dt);
}

export function addDaysIso(isoDate: string, offsetDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + offsetDays));
  return dt.toISOString().slice(0, 10);
}

export function getWeekDatesMonToSun(anchorIso: string): string[] {
  const [y, m, d] = anchorIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const dayOfWeek = dt.getUTCDay(); // 0=Sun, 1=Mon, ...
  const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + diffToMon));
  return Array.from({ length: 7 }, (_, i) => {
    const next = new Date(monday);
    next.setUTCDate(monday.getUTCDate() + i);
    return next.toISOString().slice(0, 10);
  });
}

export function getIsoWeekdayCode(isoDate: string): WeekdayCode {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return UTC_DAY_TO_CODE[dt.getUTCDay()] ?? "Mon";
}

export function defaultScheduledDaysForSlot(dayGroup?: string | null): WeekdayCode[] {
  if (dayGroup === "weekend") return ["Sat", "Sun"];
  if (dayGroup === "daily") return [...WEEKDAY_CODES];
  return ["Mon", "Tue", "Wed", "Thu", "Fri"];
}

export function sortWeekdayCodes(days: readonly string[]): WeekdayCode[] {
  const valid = new Set(
    days.filter((d): d is WeekdayCode => (WEEKDAY_CODES as readonly string[]).includes(d))
  );
  return WEEKDAY_CODES.filter((code) => valid.has(code));
}

export function resolveBatchScheduledDays(
  scheduledDays?: readonly string[] | null,
  slotDayGroup?: string | null
): WeekdayCode[] {
  if (scheduledDays && scheduledDays.length > 0) {
    const sorted = sortWeekdayCodes(scheduledDays);
    if (sorted.length > 0) return sorted;
  }
  return defaultScheduledDaysForSlot(slotDayGroup);
}

export function getStudentEffectiveJoinDate(
  student: { admissionDate?: string | null; createdAt: Date | string },
  batchStartDate?: string | null
): string {
  const rawJoined =
    student.admissionDate && /^\d{4}-\d{2}-\d{2}$/.test(student.admissionDate.trim())
      ? student.admissionDate.trim()
      : toStudioIsoDate(student.createdAt);
  if (batchStartDate && /^\d{4}-\d{2}-\d{2}$/.test(batchStartDate) && batchStartDate > rawJoined) {
    return batchStartDate;
  }
  return rawJoined;
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return dt.toLocaleDateString("en-IN", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
  });
}

export function formatWeekdayShort(isoDate: string): string {
  return getIsoWeekdayCode(isoDate);
}
