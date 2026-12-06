import Link from "next/link";
import { ProjectNav } from "@/components/layout/ProjectNav";
import { getProjectContext } from "@/features/projects/context";

export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await getProjectContext(projectId);
  return (
    <div className="flex min-h-dvh">
      <ProjectNav projectExternalId={ctx.project.externalId} projectName={ctx.project.name} viewOnly={!ctx.canEdit} />
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 pb-24 md:p-8">
        <div className="-mt-1 mb-4 flex items-center justify-between md:hidden">
          <Link href="/projects" className="font-display text-2xl font-medium italic text-primary dark:text-foreground" aria-label="All projects">
            MarryMoLu
          </Link>
          <span className="truncate pl-3 text-sm text-muted">
            {ctx.project.name}
            {!ctx.canEdit && <span className="ml-2 rounded-full bg-accent/15 px-2 py-0.5 text-xs text-accent">View only</span>}
          </span>
        </div>
        {children}
      </main>
    </div>
  );
}
