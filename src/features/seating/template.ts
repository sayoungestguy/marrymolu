import type { Cell } from "@/lib/spreadsheet";

/** Columns shared by the guest import template and the seating export (so exports re-import cleanly). */
export const GUEST_COLUMNS = ["Name", "Side", "Relationship", "Group", "Dietary", "RSVP", "Event", "Plus-one of", "Table"] as const;
export const GUEST_WIDTHS = [28, 10, 16, 20, 18, 12, 12, 24, 14];

export const GUEST_EXAMPLES: string[][] = [
  ["Tan Wei Ming", "Groom", "Family", "Tan family", "", "Attending", "Both", "", "Table 1"],
  ["Lim Mei Ling", "Groom", "Family", "Tan family", "Vegetarian", "Attending", "Banquet", "Tan Wei Ming", "Table 1"],
  ["Sarah Ong", "Bride", "Friends", "Uni friends", "No pork", "Pending", "Church", "", ""],
];

export const guestTemplateRows = (): Cell[][] => [[...GUEST_COLUMNS], ...GUEST_EXAMPLES];
