import "server-only";
import { toLocationDTO } from "./types";
import { createClient } from "@/lib/supabase/server";

export const PHOTO_BUCKET = "photoshoot";

export async function listLocations(projectId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("photoshoot_locations")
    .select("external_id, name, address, maps_url, time_slot, permit_status, notes, sort_order, photoshoot_location_photos(external_id, storage_path, created_at)")
    .eq("project_id", projectId)
    .order("sort_order")
    .order("created_at");
  const rows = data ?? [];

  // Private bucket: hand the browser short-lived signed URLs, never the storage paths.
  const paths = rows.flatMap((r) => (r.photoshoot_location_photos ?? []).map((p: { storage_path: string }) => p.storage_path));
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 60 * 60);
    (signed ?? []).forEach((s) => s.path && s.signedUrl && urls.set(s.path, s.signedUrl));
  }
  return rows.map((r) => toLocationDTO(r, urls));
}
