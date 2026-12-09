"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { groupOf, pageOf } from "./nav";

/** Tabs for the pages inside the current group (e.g. Tasks · Budget). Hidden for single-page groups and when printing. */
export function SectionTabs({ projectExternalId }: { projectExternalId: string }) {
  const pathname = usePathname();
  const base = `/p/${projectExternalId}`;
  const page = pageOf(pathname, base);
  const group = groupOf(page);
  if (!group || group.pages.length < 2 || pathname !== `${base}/${page}`) return null;
  return (
    <nav aria-label={group.label} className="mb-4 print:hidden xl:hidden">
      <div className="inline-flex rounded-xl bg-foreground/5 p-1">
        {group.pages.map((p) => (
          <Link key={p.href} href={`${base}/${p.href}`} aria-current={page === p.href ? "page" : undefined}
            className={`flex min-h-10 items-center rounded-lg px-4 text-sm ${page === p.href ? "bg-surface font-bold shadow-sm" : "text-muted"}`}>
            {p.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
