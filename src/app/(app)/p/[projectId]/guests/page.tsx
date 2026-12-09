import { getProjectContext } from "@/features/projects/context";
import { GuestsView } from "@/features/seating/components/GuestsView";
import { listConstraints, listGuests, listTables } from "@/features/seating/queries";

export default async function GuestsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await getProjectContext(projectId);
  const [guests, tables, constraints] = await Promise.all([listGuests(ctx.id), listTables(ctx.id), listConstraints(ctx.id)]);
  return (
    <GuestsView
      projectExternalId={projectId}
      canEdit={ctx.canEdit}
      church={ctx.project.church}
      guests={guests}
      tables={tables}
      constraints={constraints}
      kidRule={ctx.project.kidRule}
    />
  );
}
