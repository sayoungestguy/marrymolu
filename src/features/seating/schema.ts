import { z } from "zod";
import { RSVPS, SIDES } from "./types";

const optional = (max: number) => z.string().trim().max(max).transform((v) => v || null);

export const guestSchema = z.object({
  name: z.string().trim().min(1, "Guest needs a name").max(100),
  side: z.enum(SIDES),
  relationship: optional(50),
  groupLabel: optional(60),
  dietary: optional(100),
  rsvp: z.enum(RSVPS),
  plusOneOf: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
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
      plusOneOf: nullable(100),
      table: nullable(40),
    }),
  )
  .min(1)
  .max(1000);
export type ImportGuestInput = z.infer<typeof importGuestSchema>[number];
