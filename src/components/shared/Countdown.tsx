"use client";

import { useEffect, useState } from "react";

function parts(target: number, now: number) {
  const diff = Math.max(0, target - now);
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff / 3_600_000) % 24),
    minutes: Math.floor((diff / 60_000) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

export function Countdown({ date }: { date: string }) {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (now === null) return <div className="h-20" aria-hidden />;
  const sameDay = new Date(now).toDateString() === new Date(target).toDateString();
  if (sameDay) return <p className="font-display text-5xl text-primary">Today&rsquo;s the day! 💍</p>;
  if (now > target) return <p className="font-display text-3xl text-secondary">Happily married ✨</p>;

  const p = parts(target, now);
  const cells: [number, string][] = [[p.days, "days"], [p.hours, "hrs"], [p.minutes, "min"], [p.seconds, "sec"]];
  return (
    <div className="flex justify-center gap-3 sm:gap-6" aria-label={`${p.days} days until the wedding`}>
      {cells.map(([n, label]) => (
        <div key={label} className="min-w-16 text-center">
          <div className="font-display text-4xl tabular-nums text-primary sm:text-6xl">{n}</div>
          <div className="text-xs uppercase tracking-wider text-muted">{label}</div>
        </div>
      ))}
    </div>
  );
}
