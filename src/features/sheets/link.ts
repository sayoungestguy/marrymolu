/** Parse a Google Sheets URL (or bare ID) into spreadsheet id + optional gid. */
export function parseSheetUrl(input: string): { spreadsheetId: string; gid: string | null } | null {
  const value = input.trim();
  const fromUrl = value.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]{20,})/);
  const spreadsheetId = fromUrl?.[1] ?? (/^[a-zA-Z0-9-_]{20,}$/.test(value) ? value : null);
  if (!spreadsheetId) return null;
  const gid = value.match(/[#&?]gid=(\d+)/)?.[1] ?? null;
  return { spreadsheetId, gid };
}

/** Normalise a row reference: "12" -> "A12", "b7" -> "B7", "A12:F12" kept. */
export function normaliseRowRef(input: string): string | null {
  const v = input.trim().toUpperCase();
  if (!v) return null;
  if (/^\d+$/.test(v)) return `A${v}`;
  if (/^[A-Z]{1,3}\d+(:[A-Z]{1,3}\d+)?$/.test(v)) return v;
  return null;
}

/** Deep link that opens the sheet at a given cell/range. */
export function buildSheetLink(spreadsheetId: string, gid: string | null, rowRef?: string | null): string {
  const base = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
  const parts = [gid ? `gid=${gid}` : null, rowRef ? `range=${rowRef}` : null].filter(Boolean);
  return parts.length ? `${base}#${parts.join("&")}` : base;
}
