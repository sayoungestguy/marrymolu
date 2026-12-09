# MarryMoLu: User Stories

Status: **Backlog** · **In progress** · **Done**  |  Priority: **P1** must · **P2** should · **P3** nice

## Core: Accounts & Projects
| ID | Story | Acceptance criteria | Priority | Status |
|---|---|---|---|---|
| CORE-01 | As a user, I want to sign up with a username/email and password, so that I can access MarryMoLu. | Unique username (3–30 chars, a–z 0–9 _ .); password ≥ 8; profile row created | P1 | Done |
| CORE-02 | As a user, I want to sign in with Google, so that I don't need another password. | Google OAuth works on prod + previews; profile auto-created | P1 | Done |
| CORE-03 | As a user, I want to log in with my username or email. | Either identifier works; generic error on failure | P1 | Done |
| CORE-04 | As a user, I want to reset my password. | Email reset link; new password works | P2 | Done |
| CORE-05 | As a user, I want to create multiple wedding projects, so that each wedding is kept separate. | Creator becomes owner; project list shows only my projects | P1 | Done |
| CORE-06 | As an owner, I want to invite people as editor or viewer. | Invite link with role, expires in 14 days; accepting adds membership | P1 | Done |
| CORE-07 | As an owner, I want to change or remove members' roles. | Only owners can; changes take effect immediately | P2 | Done |
| CORE-08 | As a viewer, I want a read-only view, so that I can follow along without breaking anything. | Edit controls hidden; DB rejects writes | P1 | Done |
| CORE-08 | As an editor, I want to add an optional church ceremony to the project. | Toggle in project settings; church name, address, start time; shown on the dashboard | P1 | Done |
| CORE-09 | As a new member, I want short in-app help. | ⓘ popovers on each page and key controls; unread dot until opened once | P2 | Done |
| CORE-11 | As a user, I want dates shown and typed as dd/mm/yyyy. | Typed with auto slashes or picked from a calendar; invalid dates (e.g. 31/02) flagged; stored as ISO | P1 | Done |
| CORE-12 | As a user, I want fewer, grouped navigation items. | 5 groups (Home, Planning, Guests, Wedding day, Settings); sub-pages as tabs on phones/tablets and nested links on wide screens | P1 | Done |
| CORE-13 | As an owner, I want a kid rule for the hotel. | Settings: on/off, "children under X", counts as no / half / full seat; used by seating, headcounts, print | P1 | Done |
| CORE-10 | As a user, I want clear feedback when saving and leaving. | Spinner + disabled save buttons while saving; log-out button highlights and presses in, spins while signing out; closing a modal with unsaved changes asks Discard / Keep editing; help popovers fit on phones (scrollable sheet, kept in viewport) | P1 | Done |

## Dashboard
| ID | Story | Acceptance criteria | Priority | Status |
|---|---|---|---|---|
| DASH-01 | As a member, I want a countdown to the wedding day. | Days/hours/minutes from `wedding_date`; "Today!" state | P1 | Done |
| DASH-02 | As a member, I want to see remaining, overdue and this-month tasks. | Counts + progress bar; tapping opens filtered task list | P1 | Done |
| DASH-03 | As a member, I want to see my next 5 upcoming tasks. | Sorted by due date, excludes done | P2 | Done |
| DASH-04 | As a planner, I want seating and volunteer summaries. | % guests seated; shifts without volunteers | P3 | Done |

## To-do
| ID | Story | Acceptance criteria | Priority | Status |
|---|---|---|---|---|
| TODO-01 | As an editor, I want to add, edit, complete and delete tasks. | Title required; due date, notes, assignee optional | P1 | Done |
| TODO-02 | As an editor, I want to create coloured tags and attach them to tasks. | Tags unique per project; 8 colours | P1 | Done |
| TODO-03 | As a member, I want tasks grouped by month. | Sections by due-date month; "No date" group last | P1 | Done |
| TODO-04 | As a member, I want to filter by tag, status and assignee. | Filters combine; persisted in URL | P2 | Done |
| TODO-05 | As an editor, I want to reorder tasks. | Drag or move up/down; order saved | P3 | Backlog |
| TODO-06 | As an editor, I want to link a task to its Google Sheets row. | Store `Tab!A12`; "Open in Sheet" opens that cell | P1 | Done |
| TODO-07 | As an editor, I want to download a task template (.xlsx or .csv). | Template has Title, Due date, Status, Tags, Assignee, Notes, Sheet row headers + example rows | P1 | Done |
| TODO-09 | As a member, I want to search tasks. | Matches title, notes, tags and assignee; kept in the URL | P1 | Done |
| TODO-10 | As a member, I want to filter tasks by month. | Months that have tasks, plus Overdue and No date | P1 | Done |
| TODO-08 | As an editor, I want to import my existing tasks from an Excel or CSV file. | Preview with per-row errors; skip duplicates; auto-create tags; match assignees by name; ≤ 500 rows | P1 | Done |

## Seating
| ID | Story | Acceptance criteria | Priority | Status |
|---|---|---|---|---|
| SEAT-01 | As an editor, I want to add, edit and delete guests. | Name, side, relationship, group, dietary, RSVP, plus-one | P1 | Done |
| SEAT-02 | As an editor, I want to import guests from CSV (now on the Guests page). | Template provided; preview before import | P2 | Done |
| SEAT-03 | As a member, I want to filter guests by relationship, side, group and RSVP. | Filters + search combine | P1 | Done |
| SEAT-04 | As an editor, I want to create tables with a capacity. | Name, capacity, shape | P1 | Done |
| SEAT-05 | As an editor, I want to drag and drop guests onto tables. | Works with mouse and touch; tap-to-seat on phone; capacity warning | P1 | Done |
| SEAT-06 | As an editor, I want seating recommendations. | Groups kept together, "apart" respected, plus-ones together; preview then apply | P2 | Done |
| SEAT-07 | As an editor, I want to mark guests to sit together or apart. | Constraint saved and used by SEAT-06 | P2 | Done |
| SEAT-08 | As a coordinator, I want to export the seating chart. | CSV + printable PDF | P2 | Done |
| SEAT-09 | As an editor, I want to upload the venue floor plan and seat guests on it. | Upload image; pin tables by tapping; tap/drag guests onto pins; occupancy colours; printable | P2 | Done |
| SEAT-10 | As an editor, I want to add many tables at once. | "+ Table" → Several tables: count, start number, seats, shape; existing names skipped with a live preview | P2 | Done |
| GUEST-01 | As an editor, I want a guest list page separate from seating. | Search; filter by event, side, RSVP; add/edit guests; counts for church and banquet | P1 | Done |
| GUEST-02 | As an editor, I want to mark guests as coming to church, banquet or both. | Per-guest picker plus bulk set; Event column in import/export; church-only guests lose their seat | P1 | Done |
| GUEST-03 | As a member, I want to download the guest list. | Excel/CSV sorted by name, same columns as the import template | P2 | Done |
| GUEST-04 | As an editor, I want to delete many guests at once. | Tick or select all; confirm; typing DELETE required when removing everyone; seats and rules removed too | P1 | Done |
| GUEST-06 | As a couple, I want to rate invitations by priority. | A / B / C per event (church, banquet); in the guest form, bulk bar, import/export; priority filter on Guests and Seating | P1 | Done |
| GUEST-07 | As a couple, I want to see numbers by priority. | "What if?" panel: guests, seats and tables per priority; untick a level to see the effect; young children counted by the kid rule | P1 | Done |
| GUEST-05 | As an editor, I want re-imports to skip guests I already have. | Duplicate = same Name + Side + Relationship (case-insensitive); repeats within the file and against the list are skipped; same name with a different side or relationship is imported | P1 | Done |

## Budget
| ID | Story | Acceptance | Priority | Status |
|---|---|---|---|---|
| BUDG-01 | As a couple, I want to track items against a total budget. | Categories, items with budget, quote and tax %, status; summary (budget, expected, paid, to pay) | P1 | Done |
| BUDG-02 | As a couple, I want to record payments. | Several payments per item (deposit, balance…), due date, paid on, paid by; balance = quote − paid | P1 | Done |
| BUDG-03 | As a couple, I want to see what's due. | Due and overdue list with "Mark paid"; dashboard tile for overdue and next 30 days | P1 | Done |
| BUDG-04 | As a couple, I want to see who paid what. | Split by payer | P2 | Done |
| BUDG-05 | As a couple, I want to estimate gifts. | Low / Mid / High scenarios (groups × average gift) vs expected cost; net cost and % covered; category what-if toggles | P2 | Done |
| BUDG-06 | As a couple, I want to import and export my budget sheet. | Reads the "Budget & Expenses" layout (blank category = above, "-" = not needed, deposits → paid payments, Total Budget cell); template; Excel/CSV export | P1 | Done |

## Volunteers
| ID | Story | Acceptance criteria | Priority | Status |
|---|---|---|---|---|
| VOL-01 | As an editor, I want to manage a volunteer roster. | Name, phone, role | P1 | Done |
| VOL-02 | As an editor, I want to assign volunteers to shifts/duties. | Duty, time window, location; overlap warning | P1 | Done |
| VOL-03 | As a coordinator, I want a day-of run sheet with tap-to-call. | Sorted by time; `tel:` links | P1 | Done |
| VOL-04 | As a coordinator, I want to check volunteers in. | Toggle syncs in real time | P2 | Done |
| VOL-05 | As an editor, I want to add many volunteers at once. | One / Several (grid, paste from Excel) / From Excel (template); zod validation, formula-injection and phone checks; ≤ 300 rows; duplicates (name + phone) skipped | P1 | Done |
| VOL-06 | As a coordinator, I want several people on one duty. | Multi-select on the duty; each person checked in separately; double-booking flagged per person | P1 | Done |

## Photoshoot
| ID | Story | Acceptance criteria | Priority | Status |
|---|---|---|---|---|
| PHOTO-01 | As an editor, I want to add photoshoot locations. | Name, address, maps link, time slot, permit, notes | P1 | Done |
| PHOTO-02 | As an editor, I want to order locations as a route. | Reorder saved; numbered list | P2 | Done |
| PHOTO-03 | As an editor, I want to attach reference photos. | Upload to Storage (≤ 5 MB each); thumbnails | P2 | Done |

## Google Sheets
| ID | Story | Acceptance criteria | Priority | Status |
|---|---|---|---|---|
| SHEET-01 | As an owner, I want to link my timeline Google Sheet to a project. | Spreadsheet ID + tab saved | P1 | Done |
| SHEET-02 | As an editor, I want to import tasks from the sheet. | Column mapping; duplicates matched by row ref | P2 | Backlog |
| SHEET-03 | As an editor, I want task status/date changes written back to the sheet. | Manual "Sync now"; result logged | P3 | Backlog |

## Platform
| ID | Story | Acceptance criteria | Priority | Status |
|---|---|---|---|---|
| PLAT-01 | As a member, I want changes from others to appear instantly. | Tasks, seating, check-ins update without refresh | P1 | Backlog |
| PLAT-02 | As a member, I want to install the app on my phone/iPad. | PWA manifest + icons; offline read of last data | P2 | Backlog |
| PLAT-03 | As the owner, I want the database to stay active and backed up. | Daily keep-alive; weekly backup | P1 | Backlog |

## Enhancements (ideas, not yet scheduled)
- Vendor contact book
- Guest RSVP self-service page
- Wedding-day timeline / run-of-show
- Push notifications for due tasks
- Custom domain via Hostinger
