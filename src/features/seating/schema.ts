import { z } from "zod";
import { EVENTS, PRIORITIES, RSVPS, SIDES } from "./types";

const priority = z.preprocess((v) => v ?? "", z.union([z.enum(PRIORITIES), z.literal("")]).transform((v) => v || null));

const optional = (max: number) => z.string().trim().max(max).transform((v) => v || null);

export const guestSchema = z.object({
  name: z.string().trim().min(1, "Guest needs a name").max(100),
  side: z.enum(SIDES),
  relationship: optional(50),
  groupLabel: optional(60),
  dietary: optional(100),
  rsvp: z.enum(RSVPS),
  events: z.enum(EVENTS).default("banquet"),
  plusOneOf: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  churchPriority: priority,
  banquetPriority: priority,
  isYoungChild: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
});

export const tableSchema = z.object({
  name: z.string().trim().min(1, "Table needs a name").max(40),
  capacity: z.coerce.number().int().min(1, "Capacity must be at least 1").max(50, "Capacity can be at most 50"),
  shape: z.enum(["round", "rect"]).default("round"),
});

export const pairsSchema = z.array(z.tuple([z.uuid(), z.uuid()])).max(2000);

const nullable = (max: number) => z.string().trim().max(max).nullable();
export const importGuestSchema = z
  .array(
    z.object({
      name: z.string().trim().min(1).max(100),
      side: z.enum(SIDES),
      relationship: nullable(50),
      groupLabel: nullable(60),
      dietary: nullable(100),
      rsvp: z.enum(RSVPS),
      events: z.enum(EVENTS).default("banquet"),
      plusOneOf: nullable(100),
      table: nullable(40),
      churchPriority: z.enum(PRIORITIES).nullable().default(null),
      banquetPriority: z.enum(PRIORITIES).nullable().default(null),
      isYoungChild: z.boolean().default(false),
    }),
  )
  .min(1)
  .max(1000);
export type ImportGuestInput = z.infer<typeof importGuestSchema>[number];

export const positionsSchema = z
  .array(
    z.union([
      z.object({ tableId: z.uuid(), x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
      z.object({ tableId: z.uuid(), clear: z.literal(true) }),
    ]),
  )
  .min(1)
  .max(200);

export const numberedTablesSchema = z.object({
  count: z.coerce.number().int().min(1, "At least 1 table").max(100, "Up to 100 tables"),
  capacity: z.coerce.number().int().min(1).max(50, "Capacity can be at most 50"),
  start: z.coerce.number().int().min(1, "Start at 1 or more").max(999).default(1),
  shape: z.enum(["round", "rect"]).default("round"),
});

export const bulkDeleteSchema = z.array(z.uuid()).min(1).max(1000);

export const floorplanSchema = z.object({
  path: z.string().max(200),
  width: z.number().int().min(1).max(20000),
  height: z.number().int().min(1).max(20000),
});

export const bulkEventsSchema = z.object({ guestIds: z.array(z.uuid()).min(1).max(1000), events: z.enum(EVENTS) });

export const bulkPrioritySchema = z.object({
  guestIds: z.array(z.uuid()).min(1).max(1000),
  event: z.enum(["church", "banquet"]),
  priority: z.enum(PRIORITIES).nullable(),
});

export const bulkChildSchema = z.object({ guestIds: z.array(z.uuid()).min(1).max(1000), isYoungChild: z.boolean() });
