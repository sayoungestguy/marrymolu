import { Settings } from "lucide-react";
import Link from "next/link";
import { ProjectNav } from "@/components/layout/ProjectNav";
import { SectionTabs } from "@/components/layout/SectionTabs";
import { getProjectContext } from "@/features/projects/context";

export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await getProjectContext(projectId);
  return (
    <div className="flex min-h-dvh">
      <ProjectNav projectExternalId={ctx.project.externalId} projectName={ctx.project.name} viewOnly={!ctx.canEdit} />
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 pb-24 md:p-8 print:max-w-none print:p-0">
        <div className="-mt-1 mb-4 flex items-center justify-between md:hidden print:hidden">
          <Link href="/projects" className="font-display text-2xl font-medium italic text-primary dark:text-foreground" aria-label="All projects">
            MarryMoLu
          </Link>
          <span className="flex min-w-0 items-center gap-1 pl-3 text-sm text-muted">
            <span className="truncate">{ctx.project.name}</span>
            {!ctx.canEdit && <span className="shrink-0 rounded-full bg-blush px-2 py-0.5 text-xs text-accent">View only</span>}
            <Link href={`/p/${projectId}/settings`} aria-label="Settings" className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-foreground/5">
              <Settings className="h-5 w-5" />
            </Link>
          </span>
        </div>
        <SectionTabs projectExternalId={ctx.project.externalId} />
        {children}
      </main>
    </div>
  );
}
