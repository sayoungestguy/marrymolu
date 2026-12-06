/** Columns of the task import template, shared by the .xlsx and .csv downloads. */
export const TEMPLATE_COLUMNS = ["Title", "Due date", "Status", "Tags", "Assignee", "Notes", "Sheet row"] as const;

export const TEMPLATE_EXAMPLES: string[][] = [
  ["Book the solemnisation venue", "2027-01-15", "To do", "Venue, Must-do", "", "Get 3 quotes first", ""],
  ["Send save-the-dates", "2027-02-01", "In progress", "Guests", "", "", "A12"],
];

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function templateCsv(): string {
  return [TEMPLATE_COLUMNS as readonly string[], ...TEMPLATE_EXAMPLES].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
