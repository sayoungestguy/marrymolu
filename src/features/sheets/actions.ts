"use server";

import { revalidatePath } from "next/cache";
import { parseSheetUrl } from "./link";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser, getProjectContext } from "@/features/projects/context";

export async function saveSheetLink(projectExternalId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await getProjectContext(projectExternalId);
  if (!ctx.canEdit) return { error: "You have view-only access." };
  const { supabase } = await getCurrentUser();
  const url = String(form.get("url") ?? "");
  const tabName = String(form.get("tabName") ?? "").trim() || "Timeline";

  if (!url.trim()) {
    await supabase.from("sheets_links").delete().eq("project_id", ctx.id);
    revalidatePath(`/p/${projectExternalId}`, "layout");
    return { message: "Sheet unlinked." };
  }
  const parsed = parseSheetUrl(url);
  if (!parsed) return { error: "That doesn't look like a Google Sheets link." };

  const { error } = await supabase.from("sheets_links").upsert(
    {
      project_id: ctx.id,
      spreadsheet_id: parsed.spreadsheetId,
      tab_name: tabName,
      column_map: parsed.gid ? { gid: parsed.gid } : {},
    },
    { onConflict: "project_id" },
  );
  if (error) return { error: "Could not save the sheet link." };
  revalidatePath(`/p/${projectExternalId}`, "layout");
  return { message: "Sheet linked." };
}
