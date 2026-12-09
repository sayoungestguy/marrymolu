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
  kidRuleEnabled: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
  kidAgeLimit: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int().min(1, "Age must be 1–17").max(17, "Age must be 1–17").nullable()),
  kidSeatWeight: z.preprocess((v) => (v === "" || v == null ? 0 : v), z.coerce.number().refine((n) => [0, 0.5, 1].includes(n), "Pick how a child counts")),
}).refine((p) => !p.kidRuleEnabled || p.kidAgeLimit, { message: "Enter the age for the kid rule, or turn it off", path: ["kidAgeLimit"] })
  .refine((p) => !p.hasChurch || p.churchName, { message: "Add the church name, or untick the church ceremony", path: ["churchName"] });

export const roleSchema = z.enum(["owner", "editor", "viewer"]);

export const inviteSchema = z.object({
  email: z.email("Enter a valid email"),
  role: z.enum(["editor", "viewer"]),
});
