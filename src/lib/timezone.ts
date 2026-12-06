/** Time-zone helpers: run-sheet times are entered and shown in the wedding's zone, not the server's. */

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function zoneParts(date: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute") };
}

function offsetMs(date: Date, tz: string) {
  const p = zoneParts(date, tz);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min) - Math.floor(date.getTime() / 60_000) * 60_000;
}

/** "2027-09-18" + "18:30" in `tz` -> UTC Date. */
export function zonedToUtc(date: string, time: string, tz: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let utc = guess - offsetMs(new Date(guess), tz);
  const second = guess - offsetMs(new Date(utc), tz); // correct across DST changes
  if (second !== utc) utc = second;
  return new Date(utc);
}

/** UTC ISO string -> { date: "YYYY-MM-DD", time: "HH:MM" } in `tz`. */
export function utcToZoned(iso: string, tz: string): { date: string; time: string } {
  const p = zoneParts(new Date(iso), tz);
  const pad = (n: number) => String(n).padStart(2, "0");
  return { date: `${p.y}-${pad(p.m)}-${pad(p.d)}`, time: `${pad(p.h)}:${pad(p.min)}` };
}

/** "6:30am" */
export function formatTime(iso: string, tz: string): string {
  return new Intl.DateTimeFormat("en-SG", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: true })
    .format(new Date(iso))
    .replace(/\s/g, "")
    .toLowerCase();
}

/** "Saturday, 18 September 2027" for a YYYY-MM-DD date. */
export function formatDayLong(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-SG", {
    timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

export const COMMON_TIME_ZONES = [
  "Asia/Singapore", "Asia/Kuala_Lumpur", "Asia/Jakarta", "Asia/Bangkok", "Asia/Manila", "Asia/Hong_Kong",
  "Asia/Shanghai", "Asia/Taipei", "Asia/Tokyo", "Asia/Seoul", "Asia/Kolkata", "Asia/Dubai", "Australia/Perth",
  "Australia/Sydney", "Pacific/Auckland", "Europe/London", "Europe/Paris", "America/New_York", "America/Los_Angeles", "UTC",
];
