import { getProjectContext } from "@/features/projects/context";
import { VolunteersView } from "@/features/volunteers/components/VolunteersView";
import { listMembers, listShifts } from "@/features/volunteers/queries";

export default async function VolunteersPage({
  params, searchParams,
}: { params: Promise<{ projectId: string }>; searchParams: Promise<{ view?: string }> }) {
  const { projectId } = await params;
  const { view } = await searchParams;
  const ctx = await getProjectContext(projectId);
  const [members, shifts] = await Promise.all([listMembers(ctx.id), listShifts(ctx.id)]);
  return (
    <VolunteersView
      pid={projectId}
      canEdit={ctx.canEdit}
      tz={ctx.project.timeZone}
      weddingDate={ctx.project.weddingDate}
      members={members}
      shifts={shifts}
      view={view === "roster" ? "roster" : "runsheet"}
    />
  );
}
