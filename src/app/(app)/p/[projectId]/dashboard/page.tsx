import { HelpTip } from "@/components/shared/HelpTip";
import { AlertCircle, CalendarDays, CheckCircle2, ListTodo } from "lucide-react";
import Link from "next/link";
import { ArchCountdown } from "@/components/shared/Countdown";
import { TagChip } from "@/components/shared/TagChip";
import { getProjectContext } from "@/features/projects/context";
import { taskStats } from "@/features/tasks/grouping";
import { listTasks } from "@/features/tasks/queries";
import { listGuests } from "@/features/seating/queries";
import { listShifts } from "@/features/volunteers/queries";
import { listUnpaidPayments } from "@/features/budget/queries";
import { formatMoney } from "@/features/budget/money";
import { formatDate, todayISO } from "@/lib/dates";
import { ui } from "@/lib/ui";

export default async function DashboardPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await getProjectContext(projectId);
  const [tasks, guests, shifts, unpaid] = await Promise.all([
    listTasks(ctx.id), listGuests(ctx.id, { banquetOnly: true }), listShifts(ctx.id), listUnpaidPayments(ctx.id),
  ]);
  const dutiesFilled = shifts.filter((s) => s.assignees.length).length;
  const invited = guests.filter((g) => g.rsvp !== "declined");
  const seated = invited.filter((g) => g.tableExternalId).length;
  const today = todayISO();
  const stats = taskStats(tasks, today);
  const pct = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;
  const upcoming = tasks.filter((t) => t.status !== "done").slice(0, 5);
  const base = `/p/${projectId}/tasks`;
  const { project } = ctx;
  const in30 = new Date(Date.parse(`${today}T00:00:00Z`) + 30 * 86_400_000).toISOString().slice(0, 10);
  const overduePay = unpaid.filter((p) => p.dueDate < today);
  const soonPay = unpaid.filter((p) => p.dueDate >= today && p.dueDate <= in30);
  const sum = (list: typeof unpaid) => formatMoney(list.reduce((n, p) => n + p.amount, 0), project.currency);

  const tiles = [
    { label: "Remaining", value: stats.remaining, icon: ListTodo, href: `${base}?status=open`, tone: "text-foreground" },
    { label: "Overdue", value: stats.overdue, icon: AlertCircle, href: `${base}?status=open`, tone: stats.overdue ? "text-accent" : "text-foreground" },
    { label: "Due this month", value: stats.thisMonth, icon: CalendarDays, href: `${base}?status=open`, tone: "text-foreground" },
    { label: "Done", value: stats.done, icon: CheckCircle2, href: `${base}?status=done`, tone: "text-foreground" },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 className={`${ui.h1} flex items-center gap-1`}>{project.name}<HelpTip topic="dashboard" /></h1>
        <p className={ui.muted}>{[project.coupleNames, project.venue, formatDate(project.weddingDate)].filter(Boolean).join(" · ")}</p>
        {project.church && (
          <p className={`${ui.muted} text-sm`}>
            Church: {[project.church.name, project.church.time, project.church.address].filter(Boolean).join(" · ")}
          </p>
        )}
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(280px,340px)_1fr]">
        <ArchCountdown date={project.weddingDate} names={project.coupleNames} />
        <div className="space-y-4">
          <section className="grid grid-cols-2 gap-3">
            {tiles.map(({ label, value, icon: Icon, href, tone }) => (
              <Link key={label} href={href} className={`${ui.card} transition hover:border-accent/40`}>
                <Icon className="mb-2 h-5 w-5 text-muted" />
                <div className={`font-display text-4xl font-semibold tabular-nums ${tone}`}>{value}</div>
                <div className="text-sm text-muted">{label}</div>
              </Link>
            ))}
          </section>
          <section className={ui.card}>
            <div className="mb-2 flex justify-between text-sm">
              <span className="font-bold">Checklist progress</span>
              <span className="text-muted">{stats.done} of {stats.total} done · {pct}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-blush" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
            </div>
          </section>
          <div className="grid grid-cols-2 gap-3">
            <Link href={`/p/${projectId}/seating`} className={`${ui.card} transition hover:border-accent/40`}>
              <span className="text-sm text-muted">Guests seated</span>
              <span className="block font-display text-2xl font-semibold tabular-nums">{seated} / {invited.length}</span>
            </Link>
            <Link href={`/p/${projectId}/volunteers`} className={`${ui.card} transition hover:border-accent/40`}>
              <span className="text-sm text-muted">Volunteer duties</span>
              <span className={`block font-display text-2xl font-semibold tabular-nums ${dutiesFilled < shifts.length ? "text-accent" : ""}`}>
                {dutiesFilled} / {shifts.length} filled
              </span>
            </Link>
          </div>
          {(overduePay.length > 0 || soonPay.length > 0) && (
            <Link href={`/p/${projectId}/budget`} className={`${ui.card} block transition hover:border-accent/40`}>
              <span className="text-sm text-muted">Payments</span>
              {overduePay.length > 0 && <span className="block font-bold text-accent">{overduePay.length} overdue · {sum(overduePay)}</span>}
              {soonPay.length > 0 && <span className="block">{soonPay.length} due in the next 30 days · {sum(soonPay)}</span>}
              <span className="block text-xs text-muted">Next: {(overduePay[0] ?? soonPay[0]).itemName} · {formatDate((overduePay[0] ?? soonPay[0]).dueDate)}</span>
            </Link>
          )}
          {!project.weddingDate && (
            <p className={ui.muted}>
              Set your wedding date in <Link href={`/p/${projectId}/settings`} className="text-accent">Settings</Link> to start the countdown.
            </p>
          )}
        </div>
      </div>

      <section className={ui.card}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl">Up next</h2>
          <Link href={base} className="text-sm text-accent">All tasks →</Link>
        </div>
        {upcoming.length === 0 ? (
          <p className={ui.muted}>Nothing pending. Enjoy the moment ✨</p>
        ) : (
          <ul className="divide-y divide-line">
            {upcoming.map((t) => (
              <li key={t.externalId} className="flex flex-wrap items-center gap-2 py-3">
                <span className="flex-1">{t.title}</span>
                {t.tags.map((g) => <TagChip key={g.externalId} name={g.name} color={g.color} />)}
                {t.dueDate && (
                  <span className={`text-sm ${t.dueDate < today ? "font-bold text-accent" : "text-muted"}`}>{formatDate(t.dueDate)}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
