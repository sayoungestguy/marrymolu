import { cellText as text, normaliseHeader } from "@/lib/spreadsheet";
import { parsePriority } from "./headcount";
import type { GuestEvents, Priority, Rsvp, Side } from "./types";

export const MAX_GUEST_ROWS = 1000;

export type GuestImportRow = {
  line: number;
  name: string;
  side: Side;
  relationship: string | null;
  groupLabel: string | null;
  dietary: string | null;
  rsvp: Rsvp;
  events: GuestEvents;
  plusOneOf: string | null; // a guest's name
  table: string | null; // a table's name
  churchPriority: Priority | null;
  banquetPriority: Priority | null;
  isYoungChild: boolean;
};
export type GuestImportError = { line: number; message: string };

type Field = Exclude<keyof GuestImportRow, "line"> | "inviteChurch" | "inviteBanquet";
const ALIASES: Record<string, Field> = {
  name: "name", guest: "name", "guest name": "name", "full name": "name", "potential guest name": "name",
  side: "side", "bride or groom": "side", inviter: "side", "invited by": "side",
  relationship: "relationship", relation: "relationship", "family friend": "relationship", category: "relationship",
  group: "groupLabel", "group label": "groupLabel", household: "groupLabel", family: "groupLabel",
  dietary: "dietary", diet: "dietary", "dietary requirements": "dietary", allergies: "dietary",
  rsvp: "rsvp", "rsvp status": "rsvp", attending: "rsvp", status: "rsvp",
  event: "events", events: "events", "invited to": "events", ceremony: "events", "church banquet": "events", "church or banquet": "events",
  "plus one of": "plusOneOf", "plus one": "plusOneOf", "partner of": "plusOneOf", "guest of": "plusOneOf",
  table: "table", "table name": "table", "table no": "table", "table number": "table",
  "church priority": "churchPriority", "banquet priority": "banquetPriority",
  child: "isYoungChild", "young child": "isYoungChild", kid: "isYoungChild", "child under age": "isYoungChild", "baby seat": "isYoungChild",
  "invite to church": "inviteChurch", church: "inviteChurch", "invite to banquet": "inviteBanquet", banquet: "inviteBanquet",
};

/** "Yes", "Yes Church", "Y", "true" -> true; "No Banquet", "No" -> false; blank -> undefined. Unknown -> null. */
export function parseYesNo(v: unknown): boolean | undefined | null {
  const s = normaliseHeader(v);
  if (!s) return undefined;
  if (/^(yes|y|true|1|x|✓)\b/.test(s)) return true;
  if (/^(no|n|false|0)\b/.test(s)) return false;
  return null;
}

export function parseSide(v: unknown): Side | undefined {
  const s = normaliseHeader(v);
  if (!s || ["both", "mutual", "shared", "either"].includes(s)) return "both";
  if (["bride", "b", "bride side"].includes(s)) return "bride";
  if (["groom", "g", "groom side"].includes(s)) return "groom";
  return undefined;
}

export function parseRsvp(v: unknown): Rsvp | undefined {
  const s = normaliseHeader(v);
  if (!s || ["pending", "maybe", "unknown", "tbc", "invited", "no reply"].includes(s)) return "pending";
  if (["attending", "yes", "y", "accepted", "coming", "confirmed", "true"].includes(s)) return "attending";
  if (["declined", "no", "n", "not attending", "not coming", "false"].includes(s)) return "declined";
  return undefined;
}

export function parseEvents(v: unknown): GuestEvents | undefined {
  const s = normaliseHeader(v).replace(/\s*(&|\+|and|,)\s*/g, " & ");
  if (!s || ["banquet", "dinner", "reception", "lunch"].includes(s)) return "banquet";
  if (["church", "ceremony", "church only", "service", "solemnisation", "mass"].includes(s)) return "church";
  if (["both", "all", "church banquet", "church & banquet", "banquet & church", "church & dinner", "ceremony & reception"].includes(s)) return "both";
  return undefined;
}

/** A plain number like 3 becomes "Table 3"; anything else is kept as written. */
export const normaliseTableName = (v: string) => (/^\d{1,3}$/.test(v) ? `Table ${Number(v)}` : v).slice(0, 40);

export const nameKey = (v: string) => v.trim().toLowerCase().replace(/\s+/g, " ");

/** Duplicate check for imports: Name + Side + Relationship, compared in lower case. */
export const guestKey = (g: { name: string; side: string; relationship?: string | null }) =>
  [nameKey(g.name), g.side.toLowerCase(), nameKey(g.relationship ?? "")].join("|");

export function mapGuestRows(table: unknown[][]): { rows: GuestImportRow[]; errors: GuestImportError[]; unknownHeaders: string[]; duplicates: GuestImportError[] } {
  const errors: GuestImportError[] = [];
  const headerIdx = table.findIndex((r) => r.some((c) => text(c) !== ""));
  if (headerIdx < 0) return { rows: [], errors: [{ line: 1, message: "The file is empty." }], unknownHeaders: [], duplicates: [] };
  const cols = new Map<Field, number>();
  const unknownHeaders: string[] = [];
  table[headerIdx].forEach((h, i) => {
    const f = ALIASES[normaliseHeader(h)];
    if (f && !cols.has(f)) cols.set(f, i);
    else if (text(h)) unknownHeaders.push(text(h));
  });
  if (!cols.has("name")) return { rows: [], errors: [{ line: headerIdx + 1, message: 'No "Name" column found. Use the template headers.' }], unknownHeaders, duplicates: [] };

  const get = (r: unknown[], f: Field) => (cols.has(f) ? text(r[cols.get(f)!]) : "");
  const rows: GuestImportRow[] = [];
  const seen = new Map<string, number>();
  const duplicates: GuestImportError[] = [];
  for (let i = headerIdx + 1; i < table.length; i++) {
    const r = table[i], line = i + 1;
    if (!r || r.every((c) => text(c) === "")) continue;
    if (rows.length + errors.length >= MAX_GUEST_ROWS) {
      errors.push({ line, message: `Only the first ${MAX_GUEST_ROWS} rows can be imported at once.` });
      break;
    }
    const name = get(r, "name").replace(/\s+/g, " ");
    const side = parseSide(get(r, "side"));
    const rsvp = parseRsvp(get(r, "rsvp"));
    let events = parseEvents(get(r, "events"));
    // Separate "Invite to Church" / "Invite to Banquet" yes/no columns (as in many planning sheets).
    const inC = parseYesNo(get(r, "inviteChurch")), inB = parseYesNo(get(r, "inviteBanquet"));
    if (!get(r, "events") && (inC !== undefined || inB !== undefined)) {
      const church = inC === true;
      const banquet = inB === undefined ? !church : inB === true;
      events = inC === null || inB === null || (!church && !banquet) ? undefined : church && banquet ? "both" : church ? "church" : "banquet";
    }
    const churchPriority = parsePriority(get(r, "churchPriority"));
    const banquetPriority = parsePriority(get(r, "banquetPriority"));
    const childCell = get(r, "isYoungChild");
    const isYoungChild = parseYesNo(childCell) === true || /baby|child|kid/i.test(get(r, "banquetPriority") + " " + get(r, "churchPriority"));
    const plusOneOf = get(r, "plusOneOf");
    const tableName = get(r, "table");
    const relationship = get(r, "relationship");
    const problems = [
      !name && "missing name",
      name.length > 100 && "name is longer than 100 characters",
      side === undefined && `unknown side "${get(r, "side")}" (use Bride, Groom or Both)`,
      events === undefined && (get(r, "events")
        ? `unknown event "${get(r, "events")}" (use Church, Banquet or Both)`
        : "not invited to church or banquet (check the Invite columns)"),
      churchPriority === undefined && `unknown church priority "${get(r, "churchPriority")}" (use A, B or C)`,
      banquetPriority === undefined && `unknown banquet priority "${get(r, "banquetPriority")}" (use A, B or C)`,
      rsvp === undefined && `unknown RSVP "${get(r, "rsvp")}" (use Attending, Pending or Declined)`,
      plusOneOf && nameKey(plusOneOf) === nameKey(name) && "can't be their own plus-one",
      get(r, "relationship").length > 50 && "relationship is longer than 50 characters",
      get(r, "groupLabel").length > 60 && "group is longer than 60 characters",
      get(r, "dietary").length > 100 && "dietary is longer than 100 characters",
    ].filter(Boolean) as string[];
    if (problems.length) { errors.push({ line, message: problems.join("; ") }); continue; }
    const key = guestKey({ name, side: side!, relationship });
    const dupOf = seen.get(key);
    if (dupOf !== undefined) { duplicates.push({ line, message: `same name, side and relationship as row ${dupOf}` }); continue; }
    seen.set(key, line);
    rows.push({
      line, name, side: side!, rsvp: rsvp!, events: events!,
      relationship: relationship || null,
      groupLabel: get(r, "groupLabel") || null,
      dietary: get(r, "dietary") || null,
      plusOneOf: plusOneOf || null,
      table: tableName ? normaliseTableName(tableName) : null,
      churchPriority: events === "banquet" ? null : churchPriority!,
      banquetPriority: events === "church" ? null : banquetPriority!,
      isYoungChild,
    });
  }
  return { rows, errors, unknownHeaders, duplicates };
}
