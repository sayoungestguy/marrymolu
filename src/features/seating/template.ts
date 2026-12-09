import type { Cell } from "@/lib/spreadsheet";

/** Columns shared by the guest import template and the seating export (so exports re-import cleanly). */
export const GUEST_COLUMNS = ["Name", "Side", "Relationship", "Group", "Dietary", "RSVP", "Event", "Plus-one of", "Table", "Church priority", "Banquet priority", "Young child"] as const;
export const GUEST_WIDTHS = [28, 10, 16, 20, 18, 12, 12, 24, 14, 14, 14, 12];

export const GUEST_EXAMPLES: string[][] = [
  ["Tan Wei Ming", "Groom", "Family", "Tan family", "", "Attending", "Both", "", "Table 1", "A", "A", ""],
  ["Lim Mei Ling", "Groom", "Family", "Tan family", "Vegetarian", "Attending", "Banquet", "Tan Wei Ming", "Table 1", "", "B", ""],
  ["Sarah Ong", "Bride", "Friends", "Uni friends", "No pork", "Pending", "Church", "", "", "B", "", ""],
  ["Tan Xiao Bao", "Groom", "Family", "Tan family", "", "Attending", "Banquet", "", "Table 1", "", "A", "Yes"],
];

export const guestTemplateRows = (): Cell[][] => [[...GUEST_COLUMNS], ...GUEST_EXAMPLES];
