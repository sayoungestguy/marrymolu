import { z } from "zod";

const optional = (max: number) => z.string().trim().max(max).transform((v) => v || null);

export const memberSchema = z.object({
  name: z.string().trim().min(1, "Volunteer needs a name").max(80),
  phone: z.string().trim().max(30).regex(/^[+\d\s()-]*$/, "Phone can only contain digits, spaces, +, - and ( )").transform((v) => v || null),
  role: optional(60),
});

const time = z.string().trim().regex(/^(\d{2}:\d{2})?$/, "Invalid time");

export const shiftSchema = z
  .object({
    duty: z.string().trim().min(1, "Duty needs a name").max(80),
    member: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
    date: z.string().trim().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Invalid date"),
    start: time,
    end: time,
    location: optional(100),
  })
  .refine((s) => !(s.start || s.end) || s.date, { message: "Pick a date for this time", path: ["date"] })
  .refine((s) => !s.end || s.start, { message: "Add a start time too", path: ["start"] })
  .refine((s) => !s.start || !s.end || s.end > s.start, { message: "End time must be after the start time", path: ["end"] });
