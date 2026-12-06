"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { PHOTO_BUCKET } from "./queries";
import { isValidPhotoPath, MAX_PHOTOS_PER_LOCATION } from "./route";
import { locationSchema } from "./schema";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser, getProjectContext } from "@/features/projects/context";

const isUuid = (v: unknown): v is string => z.uuid().safeParse(v).success;

async function editable(pid: string) {
  const ctx = await getProjectContext(pid);
  if (!ctx.canEdit) throw new Error("View-only access");
  const { supabase } = await getCurrentUser();
  return { ctx, supabase };
}

const refresh = (pid: string) => revalidatePath(`/p/${pid}`, "layout");

function parseLocation(form: FormData) {
  return locationSchema.safeParse({
    name: form.get("name") ?? "", address: form.get("address") ?? "", mapsUrl: form.get("mapsUrl") ?? "",
    timeSlot: form.get("timeSlot") ?? "", permit: form.get("permit") ?? "not_needed", notes: form.get("notes") ?? "",
  });
}

const toRow = (l: z.infer<typeof locationSchema>) => ({
  name: l.name, address: l.address, maps_url: l.mapsUrl, time_slot: l.timeSlot, permit_status: l.permit, notes: l.notes,
});

export async function createLocation(pid: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(pid);
  const parsed = parseLocation(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { data: last } = await supabase
    .from("photoshoot_locations").select("sort_order").eq("project_id", ctx.id)
    .order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase
    .from("photoshoot_locations")
    .insert({ project_id: ctx.id, sort_order: (last?.sort_order ?? -1) + 1, ...toRow(parsed.data) });
  if (error) return { error: "Could not add the location." };
  refresh(pid);
  return { message: `${parsed.data.name} added.` };
}

export async function updateLocation(pid: string, locationId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(pid);
  const parsed = parseLocation(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!isUuid(locationId)) return { error: "Location not found." };
  const { error } = await supabase.from("photoshoot_locations").update(toRow(parsed.data)).eq("project_id", ctx.id).eq("external_id", locationId);
  if (error) return { error: "Could not save the location." };
  refresh(pid);
  return { message: "Saved." };
}

export async function deleteLocation(pid: string, locationId: string) {
  const { ctx, supabase } = await editable(pid);
  if (!isUuid(locationId)) return;
  const { data: loc } = await supabase
    .from("photoshoot_locations").select("id, photoshoot_location_photos(storage_path)")
    .eq("project_id", ctx.id).eq("external_id", locationId).maybeSingle();
  if (!loc) return;
  const paths = (loc.photoshoot_location_photos ?? []).map((p: { storage_path: string }) => p.storage_path);
  if (paths.length) await supabase.storage.from(PHOTO_BUCKET).remove(paths);
  await supabase.from("photoshoot_locations").delete().eq("id", loc.id);
  refresh(pid);
}

/** Save a new route order (array of location external ids, first stop first). */
export async function reorderLocations(pid: string, orderedIds: string[]): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  if (!Array.isArray(orderedIds) || orderedIds.length > 200 || !orderedIds.every(isUuid)) return { error: "Invalid order." };
  const results = await Promise.all(
    orderedIds.map((id, i) =>
      supabase.from("photoshoot_locations").update({ sort_order: i }).eq("project_id", ctx.id).eq("external_id", id),
    ),
  );
  if (results.some((r) => r.error)) return { error: "Could not save the new order." };
  refresh(pid);
  return {};
}

/** Record a photo the browser has already uploaded to storage (storage rules checked the upload). */
export async function recordPhoto(pid: string, locationId: string, path: string): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  if (!isUuid(locationId) || typeof path !== "string" || !isValidPhotoPath(path, pid, locationId)) return { error: "Invalid photo." };
  const { data: loc } = await supabase
    .from("photoshoot_locations").select("id, photoshoot_location_photos(count)")
    .eq("project_id", ctx.id).eq("external_id", locationId).maybeSingle();
  const count = (loc?.photoshoot_location_photos as unknown as { count: number }[] | undefined)?.[0]?.count ?? 0;
  if (!loc || count >= MAX_PHOTOS_PER_LOCATION) {
    await supabase.storage.from(PHOTO_BUCKET).remove([path]);
    return { error: loc ? `Up to ${MAX_PHOTOS_PER_LOCATION} photos per location.` : "Location not found." };
  }
  const { error } = await supabase.from("photoshoot_location_photos").insert({ project_id: ctx.id, location_id: loc.id, storage_path: path });
  if (error) {
    await supabase.storage.from(PHOTO_BUCKET).remove([path]);
    return { error: "Could not save the photo." };
  }
  refresh(pid);
  return {};
}

export async function deletePhoto(pid: string, photoId: string) {
  const { ctx, supabase } = await editable(pid);
  if (!isUuid(photoId)) return;
  const { data: photo } = await supabase
    .from("photoshoot_location_photos").select("id, storage_path").eq("project_id", ctx.id).eq("external_id", photoId).maybeSingle();
  if (!photo) return;
  await supabase.storage.from(PHOTO_BUCKET).remove([photo.storage_path]);
  await supabase.from("photoshoot_location_photos").delete().eq("id", photo.id);
  refresh(pid);
}
