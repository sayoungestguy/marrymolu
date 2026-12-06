import { getProjectContext } from "@/features/projects/context";
import { SeatingBoard } from "@/features/seating/components/SeatingBoard";
import { listConstraints, listGuests, listTables } from "@/features/seating/queries";

export default async function SeatingPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await getProjectContext(projectId);
  const [guests, tables, constraints] = await Promise.all([listGuests(ctx.id), listTables(ctx.id), listConstraints(ctx.id)]);
  return (
    <div className="lg:-mx-4 xl:-mx-12">
      <SeatingBoard projectExternalId={projectId} canEdit={ctx.canEdit} guests={guests} tables={tables} constraints={constraints} />
    </div>
  );
}
