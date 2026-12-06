import { PhotoshootView } from "@/features/photoshoot/components/PhotoshootView";
import { listLocations } from "@/features/photoshoot/queries";
import { getProjectContext } from "@/features/projects/context";

export default async function PhotoshootPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await getProjectContext(projectId);
  const locations = await listLocations(ctx.id);
  return <PhotoshootView pid={projectId} canEdit={ctx.canEdit} locations={locations} />;
}
