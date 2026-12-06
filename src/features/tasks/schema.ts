import { z } from "zod";
import { TAG_COLORS } from "./types";

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Task needs a title").max(200),
  notes: z.string().trim().max(2000).transform((v) => v || null),
  dueDate: z.string().trim().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Invalid date").transform((v) => v || null),
  status: z.enum(["todo", "in_progress", "done"]).default("todo"),
  assignee: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  sheetRowRef: z.string().trim().max(20),
});

export const tagSchema = z.object({
  name: z.string().trim().min(1, "Tag needs a name").max(30),
  color: z.enum(TAG_COLORS),
});
