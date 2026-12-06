import "server-only";
import { toConstraintDTO, toGuestDTO, toTableDTO } from "./types";
import { createClient } from "@/lib/supabase/server";

export async function listGuests(projectId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("seating_guests")
    .select(
      "external_id, name, side, relationship, group_label, dietary, rsvp_status, plus_one:seating_guests!plus_one_of(external_id), seating_assignments(seating_tables(external_id))",
    )
    .eq("project_id", projectId)
    .order("name");
  return (data ?? []).map(toGuestDTO);
}

export async function listTables(projectId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("seating_tables")
    .select("external_id, name, capacity, shape")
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
