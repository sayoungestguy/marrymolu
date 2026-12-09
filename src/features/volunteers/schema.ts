import { z } from "zod";

/** Text that would start a spreadsheet formula is refused, so imported data can't smuggle formulas back out. */
const FORMULA_START = /^[=+\-@]/;
const safeText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} can be at most ${max} characters`).refine((v) => !FORMULA_START.test(v), `${label} can't start with =, +, - or @`);
const optional = (max: number, label: string) => safeText(max, label).transform((v) => v || null);

export const PHONE_RE = /^\+?[0-9 ()-]{6,20}$/;
const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/\s+/g, " "))
  .refine((v) => !v || PHONE_RE.test(v), "Phone can only contain digits, spaces, +, - and ( ) (6–20 characters)")
  .transform((v) => v || null);

export const memberSchema = z.object({
  name: safeText(80, "Name").pipe(z.string().min(1, "Volunteer needs a name")),
  phone,
  role: optional(120, "Roles"),
  notes: optional(200, "Notes"),
});
export type MemberInput = z.infer<typeof memberSchema>;

export const MAX_VOLUNTEER_ROWS = 300;
export const importMembersSchema = z.array(memberSchema).min(1, "Add at least one volunteer").max(MAX_VOLUNTEER_ROWS, `Up to ${MAX_VOLUNTEER_ROWS} at a time`);

const time = z.string().trim().regex(/^(\d{2}:\d{2})?$/, "Invalid time");

export const shiftSchema = z
  .object({
    duty: z.string().trim().min(1, "Duty needs a name").max(80),
    members: z.array(z.uuid()).max(30, "Up to 30 people per duty").transform((ids) => [...new Set(ids)]),
    date: z.string().trim().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Invalid date"),
    start: time,
    end: time,
    location: z.string().trim().max(100).transform((v) => v || null),
  })
  .refine((s) => !(s.start || s.end) || s.date, { message: "Pick a date for this time", path: ["date"] })
  .refine((s) => !s.end || s.start, { message: "Add a start time too", path: ["start"] })
  .refine((s) => !s.start || !s.end || s.end > s.start, { message: "End time must be after the start time", path: ["end"] });
