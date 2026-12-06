import { ProjectNav } from "@/components/layout/ProjectNav";
import { getProjectContext } from "@/features/projects/context";

export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await getProjectContext(projectId);
  return (
    <div className="flex min-h-dvh">
      <ProjectNav projectExternalId={ctx.project.externalId} projectName={ctx.project.name} viewOnly={!ctx.canEdit} />
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 pb-24 md:p-8">
        {!ctx.canEdit && (
          <p className="mb-4 rounded-xl bg-accent/15 text-accent px-3 py-2 text-center text-sm md:hidden">View only</p>
        )}
        {children}
      </main>
    </div>
  );
}
