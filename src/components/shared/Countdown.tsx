"use client";

import { useEffect, useState } from "react";

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** Whole days from today (local) to the ISO date; negative once it has passed. */
function dayDiff(date: string, now: Date) {
  const [y, m, d] = date.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
}

/** The signature "wedding arch" countdown (see DESIGN.md). */
export function ArchCountdown({ date, names }: { date: string | null; names: string | null }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  let days = "–";
  let unit = "Set your wedding date in Settings";
  let sub = "";
  if (date && now) {
    const n = dayDiff(date, now);
    const [y, m, d] = date.split("-").map(Number);
    const long = new Date(y, m - 1, d).toLocaleDateString("en-SG", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    days = n === 0 ? "♥" : String(Math.abs(n));
    unit = n > 0 ? (n === 1 ? "day to go" : "days to go") : n === 0 ? "Today is the day!" : n === -1 ? "day married" : "days married";
    const weeks = n >= 7 ? `${plural(Math.floor(n / 7), "week")}${n % 7 ? `, ${plural(n % 7, "day")}` : ""} · ` : "";
    sub = weeks + long;
  } else if (date) {
    unit = "";
  }

  return (
    <div className="arch bg-primary px-6 pb-7 pt-16 text-center text-primary-foreground" aria-live="polite">
      <p className="font-display text-3xl font-medium italic [overflow-wrap:anywhere]">{names || "Our wedding"}</p>
      <div className={`mb-0.5 mt-4 font-display font-semibold leading-none tabular-nums ${days.length > 3 ? "text-7xl" : "text-[6.5rem]"}`}>{days}</div>
      <div className="min-h-7 text-lg">{unit}</div>
      {sub && <p className="mt-2 text-sm opacity-85">{sub}</p>}
    </div>
  );
}
