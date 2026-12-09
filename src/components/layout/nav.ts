import { CalendarHeart, ClipboardList, LayoutDashboard, Settings, Users, type LucideIcon } from "lucide-react";

export type NavPage = { href: string; label: string };
export type NavGroup = { key: string; label: string; short?: string; icon: LucideIcon; pages: NavPage[] };

/** Navigation in five groups; groups with several pages show tabs at the top of the page. */
export const GROUPS: NavGroup[] = [
  { key: "home", label: "Home", icon: LayoutDashboard, pages: [{ href: "dashboard", label: "Dashboard" }] },
  { key: "planning", label: "Planning", icon: ClipboardList, pages: [{ href: "tasks", label: "Tasks" }, { href: "budget", label: "Budget" }] },
  { key: "guests", label: "Guests", icon: Users, pages: [{ href: "guests", label: "Guest list" }, { href: "seating", label: "Seating" }] },
  { key: "day", label: "Wedding day", short: "Day-of", icon: CalendarHeart, pages: [{ href: "volunteers", label: "Volunteers" }, { href: "photoshoot", label: "Photoshoot" }] },
  { key: "settings", label: "Settings", icon: Settings, pages: [{ href: "settings", label: "Settings" }] },
];

/** The page segment right after /p/<id>/, e.g. "seating" for /p/x/seating/print. */
export const pageOf = (pathname: string, base: string) => (pathname.startsWith(`${base}/`) ? pathname.slice(base.length + 1).split("/")[0] : "");

export const groupOf = (page: string) => GROUPS.find((g) => g.pages.some((p) => p.href === page));
