"use client";

import { Armchair, Camera, CheckSquare, HandHeart, LayoutDashboard, LogOut, Settings, FolderHeart, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/features/auth/actions";

const ITEMS: { href: string; label: string; icon: typeof Settings; short?: string }[] = [
  { href: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "tasks", label: "Tasks", icon: CheckSquare },
  { href: "guests", label: "Guests", icon: Users },
  { href: "seating", label: "Seating", icon: Armchair },
  { href: "volunteers", label: "Volunteers", icon: HandHeart, short: "Helpers" },
  { href: "photoshoot", label: "Photoshoot", icon: Camera, short: "Photos" },
  { href: "settings", label: "Settings", icon: Settings },
];

export function ProjectNav({ projectExternalId, projectName, viewOnly }: { projectExternalId: string; projectName: string; viewOnly: boolean }) {
  const pathname = usePathname();
  const base = `/p/${projectExternalId}`;
  const active = (href: string) => pathname.startsWith(`${base}/${href}`);

  return (
    <>
      {/* Tablet / desktop sidebar */}
      <aside className="sticky top-0 hidden print:!hidden h-dvh w-20 shrink-0 flex-col border-r border-line bg-surface p-3 md:flex xl:w-60">
        <Link href="/projects" className="mb-6 px-2 text-3xl font-display font-medium italic text-primary dark:text-foreground">
          <span className="xl:hidden">M</span>
          <span className="hidden xl:inline">MarryMoLu</span>
        </Link>
        <p className="mb-4 hidden truncate px-2 text-sm text-muted xl:block">{projectName}</p>
        <nav className="flex flex-1 flex-col gap-1">
          {ITEMS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={`${base}/${href}`}
              title={label}
              className={`flex min-h-11 items-center gap-3 rounded-xl px-3 ${active(href) ? "bg-primary text-primary-foreground" : "hover:bg-foreground/5"}`}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span className="hidden xl:inline">{label}</span>
            </Link>
          ))}
          <Link href="/projects" title="All projects" className="flex min-h-11 items-center gap-3 rounded-xl px-3 hover:bg-foreground/5">
            <FolderHeart className="h-5 w-5 shrink-0" />
            <span className="hidden xl:inline">All projects</span>
          </Link>
        </nav>
        {viewOnly && <span className="mb-2 hidden rounded-full bg-blush text-accent px-3 py-1 text-center text-xs xl:block">View only</span>}
        <form action={signOut}>
          <button title="Log out" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-muted hover:bg-foreground/5">
            <LogOut className="h-5 w-5 shrink-0" />
            <span className="hidden xl:inline">Log out</span>
          </button>
        </form>
      </aside>

      {/* Phone bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex print:hidden border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        {ITEMS.filter((i) => i.href !== "settings").map(({ href, label, short, icon: Icon }) => (
          <Link
            key={href}
            href={`${base}/${href}`}
            className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] ${active(href) ? "text-accent" : "text-muted"}`}
          >
            <Icon className="h-5 w-5" />
            {short ?? label}
          </Link>
        ))}
      </nav>
    </>
  );
}
