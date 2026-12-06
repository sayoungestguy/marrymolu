import { CalendarHeart, LogOut } from "lucide-react";
import Link from "next/link";
import { signOut } from "@/features/auth/actions";
import { createProject } from "@/features/projects/actions";
import { ProjectForm } from "@/features/projects/components/ProjectForm";
import { getCurrentUser } from "@/features/projects/context";
import { listMyProjects } from "@/features/projects/queries";
import { daysUntil, formatDate } from "@/lib/dates";
import { ui } from "@/lib/ui";

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { profile } = await getCurrentUser();
  const projects = await listMyProjects();

  return (
    <main className="mx-auto max-w-3xl space-y-8 p-4 md:p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-4xl font-display font-medium italic text-primary dark:text-foreground">MarryMoLu</h1>
        <form action={signOut}>
          <button className={ui.btnGhost} title="Log out"><LogOut className="h-4 w-4" /><span className="hidden sm:inline">Log out</span></button>
        </form>
      </header>

      <section>
        <h2 className={ui.h1}>Hi {profile.display_name || profile.username} 👋</h2>
        <p className={ui.muted}>Pick a wedding to work on, or start a new one.</p>
        {error === "invite" && (
          <p className="mt-3 rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">That invite link is invalid or has expired.</p>
        )}
      </section>

      {projects.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {projects.map((p) => {
            const days = p.weddingDate ? daysUntil(p.weddingDate) : null;
            return (
              <li key={p.externalId}>
                <Link href={`/p/${p.externalId}/dashboard`} className={`${ui.card} block transition hover:shadow-md`}>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-xl">{p.name}</h3>
                    <span className="rounded-full bg-foreground/5 px-2 py-0.5 text-xs capitalize">{p.role}</span>
                  </div>
                  {p.coupleNames && <p className="text-sm">{p.coupleNames}</p>}
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
                    <CalendarHeart className="h-4 w-4" />
                    {p.weddingDate ? `${formatDate(p.weddingDate)}${days !== null && days >= 0 ? ` · ${days} days to go` : ""}` : "Date not set"}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <section className={ui.card}>
        <h2 className="mb-4 font-display text-xl">Start a new wedding project</h2>
        <ProjectForm action={createProject} submitLabel="Create project" />
      </section>
    </main>
  );
}
