import { z } from "zod";
import { PERMITS } from "./types";

const optional = (max: number) => z.string().trim().max(max).transform((v) => v || null);

export const locationSchema = z.object({
  name: z.string().trim().min(1, "Location needs a name").max(100),
  address: optional(200),
  mapsUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || /^https:\/\/\S+$/i.test(v), "Maps link must start with https://")
    .transform((v) => v || null),
  timeSlot: optional(60),
  permit: z.enum(PERMITS),
  notes: optional(1000),
});
