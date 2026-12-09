import { getProjectContext } from "@/features/projects/context";
import { SeatingBoard } from "@/features/seating/components/SeatingBoard";
import { getFloorplan, listConstraints, listGuests, listTables } from "@/features/seating/queries";

export default async function SeatingPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await getProjectContext(projectId);
  const [guests, tables, constraints, floorplan] = await Promise.all([
    listGuests(ctx.id, { banquetOnly: true }), listTables(ctx.id), listConstraints(ctx.id), getFloorplan(ctx.id),
  ]);
  return (
    <div className="lg:-mx-4 xl:-mx-12">
      <SeatingBoard projectExternalId={projectId} canEdit={ctx.canEdit} guests={guests} tables={tables} constraints={constraints} floorplan={floorplan} kidRule={ctx.project.kidRule} />
    </div>
  );
}
