/** Copy for the in-app help popovers (HelpTip). Keep each tip short: a title, 1–3 sentences, up to 3 steps. */
export type HelpTopic = keyof typeof HELP;
export type HelpEntry = { title: string; body: string; steps?: string[] };

export const HELP = {
  dashboard: {
    title: "Your wedding at a glance",
    body: "The arch counts down to the big day. The tiles show what's left, what's overdue and what's due this month. Tap any tile to jump straight to those tasks.",
  },
  tasks: {
    title: "Everything to do, month by month",
    body: "Tasks are grouped by the month they're due, so you can see what needs attention first.",
    steps: ["Tap “Add a task” and give it a due date.", "Use tags (Venue, Attire…) and assign someone.", "Tick the circle when it's done."],
  },
  taskImport: {
    title: "Bring tasks over from Excel",
    body: "Already have a checklist? Download the template, copy your tasks into it and upload it. You'll see a preview, and nothing is saved until you press Import.",
  },
  guests: {
    title: "Your full guest list",
    body: "Everyone you're inviting lives here. Mark who's coming to the church, the banquet or both. Only banquet guests appear in Seating.",
    steps: ["Import your list from Excel, or add guests one by one.", "Set Church / Banquet / Both on each guest.", "Download the list anytime for the caterer or hotel."],
  },
  guestImport: {
    title: "Import from Excel",
    body: "Start from the template so the columns match. Event and Table are optional: leave Event blank for Banquet, and any tables you name are created and filled for you. Guests with the same name, side and relationship as someone already on the list are skipped.",
  },
  guestBulk: {
    title: "Change many guests at once",
    body: "Tick guests, or use “select all” on the current filter, then set their event or delete them together. Deleting removes their seats too and can't be undone.",
  },
  seating: {
    title: "Seat your banquet guests",
    body: "Drag a guest onto a table, or tap a guest and then tap a table. “Suggest seating” fills empty seats, keeping families and groups together and respecting “keep apart”.",
    steps: ["Add your tables with “+ Table” (several at once is fine).", "Seat guests by drag or tap.", "Export or print the plan for the venue."],
  },
  tablesMany: {
    title: "Add a whole room at once",
    body: "Create every table in one go, for example 26 tables numbered 1–26 with 10 seats each. Tables that already exist are skipped, and you can rename or resize any table later.",
  },
  floorplanPlace: {
    title: "Pin tables on the hotel's plan",
    body: "Tap where each table sits on the floor plan; we'll go through them in number order. Drag a pin to adjust it, or Skip a table that isn't on this plan.",
  },
  volunteers: {
    title: "Your helpers on the day",
    body: "Keep your helpers' contact details and give them duties. On the day, use the run sheet: tap a number to call, and tick people off as they check in.",
  },
  photoshoot: {
    title: "Plan your photo stops",
    body: "Add each location in the order you'll visit, with time, permit status and reference photos. “Open full route” opens Google Maps with every stop.",
  },
  budget: {
    title: "Your budget",
    body: "Each item has a budget (what you planned) and, once you have one, a quoted price. Add tax or service charge to the quote, then record deposits and balances as payments. Totals, what's left to pay and upcoming due dates work themselves out.",
    steps: ["Set your total budget", "Add or import items", "Record payments as you make them"],
  },
  budgetImport: {
    title: "Import your budget sheet",
    body: "Upload the workbook you already use; the Budget sheet is picked automatically. Deposits come in as paid payments with who paid them, \"-\" marks an item as not needed, and a \"Total Budget\" cell sets your overall budget.",
  },
  budgetGifts: {
    title: "Gift (ang bao) estimate",
    body: "Estimate what guests might give in a low, mid and high case. Each line is a group of guests times an average amount. We compare it with your expected cost to show the net cost and how much is covered.",
  },
  priority: {
    title: "Invitation priority",
    body: "Rate each guest A (must invite), B (nice to have) or C (if there's room), separately for church and banquet. Untick a level here to see how many guests, seats and tables you'd need without them.",
  },
  volunteerBulk: {
    title: "Add several volunteers",
    body: "Fill in a row per person, or copy the rows from Excel or Google Sheets and paste into the first Name box. Phone numbers can use digits, spaces, +, - and brackets. People already on the roster with the same name and phone are skipped.",
  },
  kidRule: {
    title: "Kid rule",
    body: "Hotels often don't charge or seat young children as a full guest. Set the age and how they count, then tick \"Child under X\" on those guests. Seating and the headcount will use your rule.",
  },
  church: {
    title: "Church ceremony",
    body: "Turn this on if there's a church service before the banquet. You can then mark each guest as coming to the church, the banquet or both on the Guests page.",
  },
  invite: {
    title: "Share the planning",
    body: "Invite family or your planner. Editors can add and change things; viewers can only look. Each invite link works once and expires after 14 days.",
  },
} satisfies Record<string, HelpEntry>;
