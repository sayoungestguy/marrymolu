import { HelpTip } from "@/components/shared/HelpTip";
import { Plus, Search, Tags } from "lucide-react";
import Link from "next/link";
import { getProjectContext } from "@/features/projects/context";
import { listMembers } from "@/features/projects/queries";
import { buildSheetLink } from "@/features/sheets/link";
import { getSheetLink } from "@/features/sheets/queries";
import { createTask } from "@/features/tasks/actions";
import { ImportTasksButton } from "@/features/tasks/components/ImportTasksDialog";
import { TagManager } from "@/features/tasks/components/TagManager";
import { TaskForm } from "@/features/tasks/components/TaskForm";
import { TaskItem } from "@/features/tasks/components/TaskItem";
import { filterTasks, groupByMonth, taskMonths } from "@/features/tasks/grouping";
import { listTags, listTasks } from "@/features/tasks/queries";
import { todayISO } from "@/lib/dates";
import { ui } from "@/lib/ui";

type Search = { tag?: string; status?: string; assignee?: string; view?: string; q?: string; month?: string };

export default async function TasksPage({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<Search> }) {
  const { projectId } = await params;
  const filters = await searchParams;
  const ctx = await getProjectContext(projectId);
  const [tasks, tags, members, sheet] = await Promise.all([
    listTasks(ctx.id), listTags(ctx.id), listMembers(ctx.id), getSheetLink(ctx.id),
  ]);
  const assignees = members.map((m) => ({ externalId: m.profileExternalId, name: m.displayName || m.username }));
  const visible = filterTasks(tasks, filters);
  const view = filters.view === "list" ? "list" : "month";
  const groups = view === "month" ? groupByMonth(visible) : [{ key: "all", label: "", tasks: visible }];
  const today = todayISO();
  const hasFilters = Boolean(filters.tag || filters.status || filters.assignee || filters.q || filters.month);
  const months = taskMonths(tasks);
  const sheetUrlFor = (ref: string | null) => (sheet && ref ? buildSheetLink(sheet.spreadsheetId, sheet.gid, ref) : null);
  const viewHref = (v: string) => {
    const q = new URLSearchParams(Object.entries({ ...filters, view: v }).filter(([, val]) => val) as [string, string][]);
    return `?${q.toString()}`;
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={`${ui.h1} flex items-center gap-1`}>Tasks<HelpTip topic="tasks" /></h1>
          <p className={ui.muted}>{tasks.filter((t) => t.status !== "done").length} remaining of {tasks.length}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        {ctx.canEdit && <ImportTasksButton projectExternalId={projectId} />}
        <div className="flex rounded-2xl bg-foreground/5 p-1 text-sm">
          {(["month", "list"] as const).map((v) => (
            <Link key={v} href={viewHref(v)} className={`rounded-xl px-4 py-2 ${view === v ? "bg-surface shadow-sm" : "text-muted"}`}>
              {v === "month" ? "By month" : "List"}
            </Link>
          ))}
        </div>
        </div>
      </header>

      {ctx.canEdit && (
        <details className={`${ui.card} group`}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-medium text-accent">
            <Plus className="h-5 w-5" /> Add a task
          </summary>
          <div className="mt-4">
            <TaskForm action={createTask.bind(null, projectId)} tags={tags} assignees={assignees} submitLabel="Add task" resetOnSuccess sheetLinked={!!sheet} />
          </div>
        </details>
      )}

      {ctx.canEdit && (
        <details className={ui.card}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-medium">
            <Tags className="h-5 w-5 text-muted" /> Manage tags
          </summary>
          <div className="mt-4"><TagManager projectExternalId={projectId} tags={tags} /></div>
        </details>
      )}

      <form className="flex flex-wrap gap-2" aria-label="Filter tasks" role="search">
        <input type="hidden" name="view" value={view} />
        <label className="relative min-w-48 flex-1 basis-full sm:basis-auto">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input type="search" name="q" defaultValue={filters.q ?? ""} maxLength={100} placeholder="Search tasks, notes, tags" aria-label="Search tasks" className={`${ui.input} pl-9`} />
        </label>
        <select name="month" defaultValue={filters.month ?? ""} aria-label="Month" className={`${ui.input} w-auto`}>
          <option value="">Any month</option>
          <option value="overdue">Overdue</option>
          {months.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
          <option value="none">No date</option>
        </select>
        <select name="status" defaultValue={filters.status ?? ""} aria-label="Status" className={`${ui.input} w-auto`}>
          <option value="">All statuses</option>
          <option value="open">Not done</option>
          <option value="todo">To do</option>
          <option value="in_progress">In progress</option>
          <option value="done">Done</option>
        </select>
        <select name="tag" defaultValue={filters.tag ?? ""} aria-label="Tag" className={`${ui.input} w-auto`}>
          <option value="">All tags</option>
          {tags.map((t) => <option key={t.externalId} value={t.externalId}>{t.name}</option>)}
        </select>
        <select name="assignee" defaultValue={filters.assignee ?? ""} aria-label="Assignee" className={`${ui.input} w-auto`}>
          <option value="">Anyone</option>
          <option value="none">Unassigned</option>
          {assignees.map((a) => <option key={a.externalId} value={a.externalId}>{a.name}</option>)}
        </select>
        <button className={ui.btnGhost}>Apply</button>
        {hasFilters && <Link href={`?view=${view}`} className={`${ui.btnGhost} border-transparent text-muted`}>Clear</Link>}
      </form>

      {visible.length === 0 ? (
        <div className={`${ui.card} py-10 text-center text-muted`}>
          {tasks.length === 0 ? "No tasks yet. Add your first one above." : "No tasks match these filters."}
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.key} className={ui.card}>
            {g.label && (
              <h2 className="mb-1 flex items-baseline justify-between font-display text-xl">
                {g.label}
                <span className="font-sans text-sm text-muted">{g.tasks.filter((t) => t.status !== "done").length} open</span>
              </h2>
            )}
            <ul className="divide-y divide-line">
              {g.tasks.map((t) => (
                <TaskItem
                  key={t.externalId}
                  projectExternalId={projectId}
                  task={t}
                  tags={tags}
                  assignees={assignees}
                  canEdit={ctx.canEdit}
                  sheetUrl={sheetUrlFor(t.sheetRowRef)}
                  today={today}
                />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
