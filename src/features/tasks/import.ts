import { normaliseRowRef } from "@/features/sheets/link";
import type { TaskStatus } from "./types";

export const MAX_IMPORT_ROWS = 500;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export type ImportRow = {
  line: number; // spreadsheet row number, for messages
  title: string;
  dueDate: string | null;
  status: TaskStatus;
  tags: string[];
  assignee: string | null;
  notes: string | null;
  sheetRowRef: string | null;
};
export type ImportError = { line: number; message: string };

type Field = "title" | "dueDate" | "status" | "tags" | "assignee" | "notes" | "sheetRowRef";
const ALIASES: Record<string, Field> = {
  title: "title", task: "title", name: "title", "task name": "title", item: "title",
  "due date": "dueDate", due: "dueDate", date: "dueDate", deadline: "dueDate", "by when": "dueDate",
  status: "status", progress: "status",
  tags: "tags", tag: "tags", category: "tags", categories: "tags", phase: "tags",
  assignee: "assignee", owner: "assignee", "assigned to": "assignee", pic: "assignee", who: "assignee",
  notes: "notes", note: "notes", remarks: "notes", details: "notes", description: "notes",
  "sheet row": "sheetRowRef", row: "sheetRowRef", "sheet ref": "sheetRowRef",
};

export const normaliseHeader = (h: unknown) =>
  String(h ?? "").trim().toLowerCase().replace(/[_\-]+/g, " ").replace(/\s+/g, " ").replace(/[*:]$/, "").trim();

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : undefined;
};

/** Returns ISO date, null for blank, or undefined if unparseable. */
export function parseDate(v: unknown): string | null | undefined {
  if (v === null || v === undefined || v === "") return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? undefined : iso(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
  if (typeof v === "number") {
    if (v < 1 || v > 2958465) return undefined; // Excel serial date (1900 system)
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
    return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  const s = String(v).trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); // DD/MM/YYYY (Singapore order)
  if (m) return iso(+m[3], +m[2], +m[1]);
  if (/^\d+(\.\d+)?$/.test(s)) return parseDate(Number(s));
  return undefined;
}

export function parseStatus(v: unknown): TaskStatus | undefined {
  const s = String(v ?? "").trim().toLowerCase().replace(/[_\-]+/g, " ");
  if (!s || ["to do", "todo", "not started", "open", "pending", "no"].includes(s)) return "todo";
  if (["in progress", "doing", "started", "ongoing", "wip"].includes(s)) return "in_progress";
  if (["done", "complete", "completed", "finished", "yes", "true", "✓", "x"].includes(s)) return "done";
  return undefined;
}

const text = (v: unknown) => (v === null || v === undefined ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).trim());

/** Map a sheet (first row = headers) into import rows plus per-row errors. */
export function mapRows(table: unknown[][]): { rows: ImportRow[]; errors: ImportError[]; unknownHeaders: string[] } {
  const errors: ImportError[] = [];
  const headerIdx = table.findIndex((r) => r.some((c) => text(c) !== ""));
  if (headerIdx < 0) return { rows: [], errors: [{ line: 1, message: "The file is empty." }], unknownHeaders: [] };
  const cols = new Map<Field, number>();
  const unknownHeaders: string[] = [];
  table[headerIdx].forEach((h, i) => {
    const f = ALIASES[normaliseHeader(h)];
    if (f && !cols.has(f)) cols.set(f, i);
    else if (text(h)) unknownHeaders.push(text(h));
  });
  if (!cols.has("title")) return { rows: [], errors: [{ line: headerIdx + 1, message: 'No "Title" column found. Use the template headers.' }], unknownHeaders };

  const get = (r: unknown[], f: Field) => (cols.has(f) ? r[cols.get(f)!] : undefined);
  const rows: ImportRow[] = [];
  for (let i = headerIdx + 1; i < table.length; i++) {
    const r = table[i], line = i + 1;
    if (!r || r.every((c) => text(c) === "")) continue;
    if (rows.length + errors.length >= MAX_IMPORT_ROWS) {
      errors.push({ line, message: `Only the first ${MAX_IMPORT_ROWS} rows can be imported at once.` });
      break;
    }
    const title = text(get(r, "title"));
    const dueDate = parseDate(get(r, "dueDate"));
    const status = parseStatus(get(r, "status"));
    const notes = text(get(r, "notes"));
    const rawRef = text(get(r, "sheetRowRef"));
    const ref = rawRef ? normaliseRowRef(rawRef) : null;
    const problems = [
      !title && "missing title",
      title.length > 200 && "title is longer than 200 characters",
      dueDate === undefined && `can't read due date "${text(get(r, "dueDate"))}"`,
      status === undefined && `unknown status "${text(get(r, "status"))}"`,
      notes.length > 2000 && "notes are longer than 2000 characters",
      rawRef && !ref && `sheet row "${rawRef}" should look like A12 or 12`,
    ].filter(Boolean) as string[];
    if (problems.length) { errors.push({ line, message: problems.join("; ") }); continue; }
    const tags = [...new Set(text(get(r, "tags")).split(/[,;]/).map((t) => t.trim().slice(0, 30)).filter(Boolean))];
    rows.push({ line, title, dueDate: dueDate ?? null, status: status!, tags, assignee: text(get(r, "assignee")) || null, notes: notes || null, sheetRowRef: ref || null });
  }
  return { rows, errors, unknownHeaders };
}
