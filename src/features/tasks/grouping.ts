import { todayISO } from "@/lib/dates";
import type { TaskDTO } from "./types";

export type MonthGroup = { key: string; label: string; tasks: TaskDTO[] };

export const NO_DATE_KEY = "no-date";

/** Group tasks by due-date month (chronological); undated tasks last. */
export function groupByMonth(tasks: TaskDTO[]): MonthGroup[] {
  const map = new Map<string, TaskDTO[]>();
  for (const t of tasks) {
    const key = t.dueDate ? t.dueDate.slice(0, 7) : NO_DATE_KEY;
    map.set(key, [...(map.get(key) ?? []), t]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a === NO_DATE_KEY ? 1 : b === NO_DATE_KEY ? -1 : a.localeCompare(b)))
    .map(([key, items]) => ({
      key,
      label: key === NO_DATE_KEY ? "No date" : monthLabel(key),
      tasks: [...items].sort((x, y) => (x.dueDate ?? "").localeCompare(y.dueDate ?? "")),
    }));
}

export function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

export type TaskStats = { total: number; done: number; remaining: number; overdue: number; thisMonth: number };

export function taskStats(tasks: TaskDTO[], today: string): TaskStats {
  const month = today.slice(0, 7);
  const open = tasks.filter((t) => t.status !== "done");
  return {
    total: tasks.length,
    done: tasks.length - open.length,
    remaining: open.length,
    overdue: open.filter((t) => t.dueDate && t.dueDate < today).length,
    thisMonth: open.filter((t) => t.dueDate?.startsWith(month)).length,
  };
}

/** `month` is "YYYY-MM", "none" (no due date) or "overdue" (open and past due). `q` searches title, notes, tags and assignee. */
export type TaskFilters = { tag?: string; status?: string; assignee?: string; q?: string; month?: string };

const matchesText = (t: TaskDTO, q: string) =>
  [t.title, t.notes, t.assignee?.name, ...t.tags.map((g) => g.name)].some((v) => v?.toLowerCase().includes(q));

function matchesMonth(t: TaskDTO, month: string, today: string) {
  if (month === "none") return !t.dueDate;
  if (month === "overdue") return t.status !== "done" && !!t.dueDate && t.dueDate < today;
  return /^\d{4}-\d{2}$/.test(month) && !!t.dueDate?.startsWith(month);
}

export function filterTasks(tasks: TaskDTO[], f: TaskFilters, today = todayISO()): TaskDTO[] {
  const q = f.q?.trim().toLowerCase().slice(0, 100);
  return tasks.filter(
    (t) =>
      (!f.tag || t.tags.some((g) => g.externalId === f.tag)) &&
      (!f.status || (f.status === "open" ? t.status !== "done" : t.status === f.status)) &&
      (!f.assignee || (f.assignee === "none" ? !t.assignee : t.assignee?.externalId === f.assignee)) &&
      (!q || matchesText(t, q)) &&
      (!f.month || matchesMonth(t, f.month, today)),
  );
}

/** Months that have tasks, oldest first, for the Month filter. */
export function taskMonths(tasks: TaskDTO[]): { key: string; label: string }[] {
  return [...new Set(tasks.map((t) => t.dueDate?.slice(0, 7)).filter((m): m is string => !!m))].sort().map((key) => ({ key, label: monthLabel(key) }));
}
