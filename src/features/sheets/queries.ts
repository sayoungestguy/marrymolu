import "server-only";
import { createClient } from "@/lib/supabase/server";

export type SheetLinkDTO = { spreadsheetId: string; gid: string | null; tabName: string };

export async function getSheetLink(projectId: number): Promise<SheetLinkDTO | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("sheets_links")
    .select("spreadsheet_id, tab_name, column_map")
    .eq("project_id", projectId)
    .maybeSingle();
  if (!data) return null;
  return {
    spreadsheetId: data.spreadsheet_id,
    gid: (data.column_map as { gid?: string } | null)?.gid ?? null,
    tabName: data.tab_name,
  };
}
