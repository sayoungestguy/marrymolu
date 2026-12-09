"use client";

import { FolderHeart } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { GROUPS, groupOf, pageOf } from "./nav";

export function ProjectNav({ projectExternalId, projectName, viewOnly }: { projectExternalId: string; projectName: string; viewOnly: boolean }) {
  const pathname = usePathname();
  const base = `/p/${projectExternalId}`;
  const page = pageOf(pathname, base);
  const current = groupOf(page);

  return (
    <>
      {/* Tablet / desktop sidebar: five groups; on wide screens the open group lists its pages. */}
      <aside className="sticky top-0 hidden print:!hidden h-dvh w-20 shrink-0 flex-col border-r border-line bg-surface p-3 md:flex xl:w-60">
        <Link href="/projects" className="mb-6 px-2 text-3xl font-display font-medium italic text-primary dark:text-foreground">
          <span className="xl:hidden">M</span>
          <span className="hidden xl:inline">MarryMoLu</span>
        </Link>
        <p className="mb-4 hidden truncate px-2 text-sm text-muted xl:block">{projectName}</p>
        <nav className="flex flex-1 flex-col gap-1" aria-label="Project">
          {GROUPS.map((g) => {
            const on = current?.key === g.key;
            const Icon = g.icon;
            return (
              <div key={g.key}>
                <Link
                  href={`${base}/${g.pages[0].href}`}
                  title={g.label}
                  aria-current={on && g.pages.length === 1 ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-xl px-3 transition ${on ? "bg-primary text-primary-foreground" : "hover:bg-foreground/5"}`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="hidden xl:inline">{g.label}</span>
                </Link>
                {on && g.pages.length > 1 && (
                  <ul className="mt-1 hidden space-y-0.5 border-l-2 border-primary/30 pl-3 ml-5 xl:block">
                    {g.pages.map((p) => (
                      <li key={p.href}>
                        <Link href={`${base}/${p.href}`} aria-current={page === p.href ? "page" : undefined}
                          className={`flex min-h-10 items-center rounded-lg px-3 text-sm ${page === p.href ? "bg-blush font-bold text-accent" : "text-muted hover:bg-foreground/5 hover:text-foreground"}`}>
                          {p.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          <Link href="/projects" title="All projects" className="mt-auto flex min-h-11 items-center gap-3 rounded-xl px-3 hover:bg-foreground/5">
            <FolderHeart className="h-5 w-5 shrink-0" />
            <span className="hidden xl:inline">All projects</span>
          </Link>
        </nav>
        {viewOnly && <span className="mb-2 hidden rounded-full bg-blush text-accent px-3 py-1 text-center text-xs xl:block">View only</span>}
        <LogoutButton />
      </aside>

      {/* Phone bottom tab bar: four groups (Settings is in the top bar). */}
      <nav aria-label="Project" className="fixed inset-x-0 bottom-0 z-20 flex print:hidden border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        {GROUPS.filter((g) => g.key !== "settings").map((g) => {
          const Icon = g.icon;
          const on = current?.key === g.key;
          return (
            <Link
              key={g.key}
              href={`${base}/${g.pages[0].href}`}
              aria-current={on ? "page" : undefined}
              className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] ${on ? "text-accent" : "text-muted"}`}
            >
              <Icon className="h-5 w-5" />
              {g.short ?? g.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
