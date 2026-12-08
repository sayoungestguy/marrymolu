import { toCsv } from "@/lib/spreadsheet";

/** Columns of the task import template, shared by the .xlsx and .csv downloads. */
export const TEMPLATE_COLUMNS = ["Title", "Due date", "Status", "Tags", "Assignee", "Notes", "Sheet row"] as const;

export const TEMPLATE_EXAMPLES: string[][] = [
  ["Book the solemnisation venue", "2027-01-15", "To do", "Venue, Must-do", "", "Get 3 quotes first", ""],
  ["Send save-the-dates", "2027-02-01", "In progress", "Guests", "", "", "A12"],
];

export const templateRows = () => [[...TEMPLATE_COLUMNS] as string[], ...TEMPLATE_EXAMPLES];
export const TEMPLATE_WIDTHS = [44, 14, 14, 24, 18, 36, 12];

export function templateCsv(): string {
  return toCsv(templateRows());
}
