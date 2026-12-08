import { z } from "zod";
import { isValidTimeZone } from "@/lib/timezone";

const optionalText = z
  .string()
  .trim()
  .max(200)
  .transform((v) => v || null);

export const projectSchema = z.object({
  name: z.string().trim().min(1, "Give the project a name").max(100),
  coupleNames: optionalText,
  weddingDate: z
    .string()
    .trim()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Invalid date")
    .transform((v) => v || null),
  venue: optionalText,
  timeZone: z.string().trim().default("Asia/Singapore").refine(isValidTimeZone, "Unknown time zone"),
  hasChurch: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
  churchName: optionalText,
  churchAddress: optionalText,
  churchTime: z
    .string()
    .trim()
    .regex(/^(\d{2}:\d{2})?$/, "Invalid time")
    .transform((v) => v || null),
}).refine((p) => !p.hasChurch || p.churchName, { message: "Add the church name, or untick the church ceremony", path: ["churchName"] });

export const roleSchema = z.enum(["owner", "editor", "viewer"]);

export const inviteSchema = z.object({
  email: z.email("Enter a valid email"),
  role: z.enum(["editor", "viewer"]),
});
