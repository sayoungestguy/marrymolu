import "server-only";
import { FLOORPLAN_BUCKET } from "./floorplan";
import { toConstraintDTO, toFloorplanDTO, toGuestDTO, toTableDTO } from "./types";
import { createClient } from "@/lib/supabase/server";

/** All guests, or only those invited to the banquet (the ones Seating works with). */
export async function listGuests(projectId: number, { banquetOnly = false }: { banquetOnly?: boolean } = {}) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("seating_guests")
    .select(
      "external_id, name, side, relationship, group_label, dietary, rsvp_status, attends_church, attends_banquet, church_priority, banquet_priority, is_young_child, plus_one:seating_guests!plus_one_of(external_id), seating_assignments(seating_tables(external_id))",
    )
    .eq("project_id", projectId)
    .order("name");
  const guests = (data ?? []).map(toGuestDTO);
  return banquetOnly ? guests.filter((g) => g.events !== "church") : guests;
}

export async function listTables(projectId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("seating_tables")
    .select("external_id, name, capacity, shape, pos_x, pos_y, is_placed")
    .eq("project_id", projectId)
    .order("created_at");
  return (data ?? []).map(toTableDTO);
}

export async function listConstraints(projectId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("seating_guest_constraints")
    .select("external_id, type, a:seating_guests!guest_a_id(external_id), b:seating_guests!guest_b_id(external_id)")
    .eq("project_id", projectId);
  return (data ?? []).map(toConstraintDTO);
}

export async function getFloorplan(projectId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("seating_floorplans")
    .select("external_id, storage_path, width, height")
    .eq("project_id", projectId)
    .maybeSingle();
  if (!data) return null;
  const { data: signed } = await supabase.storage.from(FLOORPLAN_BUCKET).createSignedUrl(data.storage_path, 60 * 60);
  return signed?.signedUrl ? toFloorplanDTO(data, signed.signedUrl) : null;
}
