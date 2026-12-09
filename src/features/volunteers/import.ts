import { cellText as text, normaliseHeader, type Cell } from "@/lib/spreadsheet";
import { MAX_VOLUNTEER_ROWS, memberSchema, type MemberInput } from "./schema";

export type MemberRowError = { line: number; message: string };

type Field = "name" | "phone" | "role" | "notes";
const ALIASES: Record<string, Field> = {
  name: "name", volunteer: "name", "full name": "name", helper: "name",
  phone: "phone", mobile: "phone", "phone number": "phone", contact: "phone", "contact number": "phone", hp: "phone", whatsapp: "phone",
  role: "role", roles: "role", "role 1": "role", "role 2": "role", "role 3": "role", duty: "role", duties: "role", position: "role",
  notes: "notes", note: "notes", remarks: "notes", confirmed: "notes", comments: "notes",
};

export const VOLUNTEER_COLUMNS = ["Name", "Phone", "Role 1", "Role 2", "Role 3", "Notes"] as const;
export const VOLUNTEER_WIDTHS = [24, 18, 22, 22, 22, 30];
export const volunteerTemplateRows = (): Cell[][] => [
  [...VOLUNTEER_COLUMNS],
  ["Marcus Lee", "+65 9123 4567", "Groomsman", "Best man", "", "Confirmed"],
  ["Daniel Tan", "9876 5432", "Church usher", "", "", ""],
  ["Grace Ong", "", "Bridesmaid", "Maid of honour", "", "Driving the bridal car"],
];

/** Same person = same name (any case/spacing) and same phone digits; with no phone, the name alone. */
export const memberKey = (m: { name: string; phone?: string | null }) =>
  `${m.name.trim().toLowerCase().replace(/\s+/g, " ")}|${(m.phone ?? "").replace(/\D/g, "")}`;

/** Validate one row with the same rules the server uses; returns the clean row or the first problem. */
export function checkMember(raw: { name: string; phone: string; role: string; notes: string }): { row?: MemberInput; error?: string } {
  const r = memberSchema.safeParse(raw);
  return r.success ? { row: r.data } : { error: r.error.issues.map((i) => i.message).join("; ") };
}

/** Spreadsheet → volunteers. Several Role columns are joined with ", "; several Notes/Confirmed columns with " · ". */
export function mapMemberRows(table: unknown[][]): { rows: MemberInput[]; errors: MemberRowError[]; duplicates: number; unknownHeaders: string[] } {
  const headerIdx = table.findIndex((r) => r.some((c) => text(c) !== ""));
  if (headerIdx < 0) return { rows: [], errors: [{ line: 1, message: "The file is empty." }], duplicates: 0, unknownHeaders: [] };
  const cols: Record<Field, number[]> = { name: [], phone: [], role: [], notes: [] };
  const unknownHeaders: string[] = [];
  table[headerIdx].forEach((h, i) => {
    const f = ALIASES[normaliseHeader(h)];
    if (f && (f === "role" || f === "notes" || !cols[f].length)) cols[f].push(i);
    else if (text(h)) unknownHeaders.push(text(h));
  });
  if (!cols.name.length) return { rows: [], errors: [{ line: headerIdx + 1, message: 'No "Name" column found. Use the template headers.' }], duplicates: 0, unknownHeaders };

  const pick = (r: unknown[], f: Field, sep: string) => cols[f].map((i) => text(r[i])).filter(Boolean).join(sep);
  const rows: MemberInput[] = [];
  const errors: MemberRowError[] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  for (let i = headerIdx + 1; i < table.length; i++) {
    const r = table[i];
    if (!r || r.every((c) => text(c) === "")) continue;
    if (rows.length + errors.length >= MAX_VOLUNTEER_ROWS) {
      errors.push({ line: i + 1, message: `Only the first ${MAX_VOLUNTEER_ROWS} rows can be imported at once.` });
      break;
    }
    const { row, error } = checkMember({ name: pick(r, "name", " "), phone: pick(r, "phone", " "), role: pick(r, "role", ", "), notes: pick(r, "notes", " · ") });
    if (error) { errors.push({ line: i + 1, message: error }); continue; }
    const k = memberKey(row!);
    if (seen.has(k)) { duplicates++; continue; }
    seen.add(k);
    rows.push(row!);
  }
  return { rows, errors, duplicates, unknownHeaders };
}

/** Rows pasted from Excel/Sheets (tab-separated): Name, Phone, Roles, Notes. */
export function parsePasted(text: string): string[][] {
  return text.replace(/\r/g, "").split("\n").filter((l) => l.trim()).map((l) => l.split("\t").map((c) => c.trim()));
}
