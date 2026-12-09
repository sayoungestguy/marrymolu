# MarryMoLu: Architecture

## Stack (all free tier)
| Layer | Tech |
|---|---|
| Frontend + server | Next.js 15 (App Router, Server Actions), TypeScript, Tailwind CSS v4, shadcn/ui |
| Database / Auth / Realtime / Storage | Supabase (Postgres 15+) |
| Drag & drop | dnd-kit |
| Google Sheets | `googleapis` (Sheets API v4) with a service account |
| Hosting | Vercel Hobby at **marrymolu.vercel.app** |
| Tests | Vitest (unit), Playwright (e2e) |

## System diagram
```
 Phone / iPad / Desktop (PWA)
            │  HTTPS
            ▼
 ┌──────────────────────────┐        ┌───────────────────────┐
 │ Next.js on Vercel        │◄──────►│ Supabase              │
 │ • RSC pages              │  SQL   │ • Postgres + RLS      │
 │ • Server Actions (DTOs)  │  Auth  │ • Auth (pwd, Google)  │
 │ • /api/sheets/sync       │        │ • Realtime            │
 │ • /api/cron/keepalive    │        │ • Storage (photos)    │
 └──────────┬───────────────┘        └──────────▲────────────┘
            │ service account                   │ websocket (realtime)
            ▼                                   │
     Google Sheets API                  Browser clients
```

## Folder structure
```
src/
  app/            routes: (auth)/, (app)/projects, (app)/p/[projectExternalId]/{dashboard,tasks,seating,volunteers,locations,settings}, api/
  components/     ui/ (shadcn), layout/ (Sidebar, BottomNav), shared/ (Countdown, TagChip…)
  features/<domain>/  components/, actions.ts, queries.ts, schema.ts (zod), types.ts (DTOs + mappers)
  lib/            supabase/{client,server}.ts, google/sheets.ts, dto.ts, utils.ts
  hooks/          useRealtime, useRole
supabase/migrations/   <timestamp>_<verb>_<object>.sql
tests/unit, tests/e2e
```

## Database conventions
- **Table names:** `<feature>_<function>`, snake_case, plural function part. Features: `core`, `todo`, `seating`, `volunteer`, `photoshoot`, `sheets`.
- **Identifiers:**
  - `id bigint generated always as identity`: internal running number. Used **only** for PK/FK and joins. **Never sent to the client.**
  - `external_id uuid unique default gen_random_uuid()`: the **only** identifier exposed in URLs, API payloads and server-action params.
- **FKs:** `<singular>_id bigint` referencing `id`.
- **Audit columns:** `created_at`, `updated_at` (trigger `core_set_updated_at`), `created_by uuid` (= `auth.uid()`).
- **Naming:** booleans `is_`/`has_`, timestamps `_at`, dates `_date`, enums `<feature>_<name>_enum`, indexes `idx_<table>_<cols>`, policies `<table>_<action>_<who>`.
- Every project-scoped table carries `project_id` (including join tables) so RLS is one uniform check.

### id / external_id flow
```
client ──(external_id)──► server action ──resolve──► id ──query──► rows
client ◄──(DTO: external_ids only)── mapper (features/*/types.ts) ◄──┘
```
`src/lib/dto.ts#assertNoInternalIds` is used in unit tests for every mapper.

## Data model
| Table | Key columns |
|---|---|
| `core_profiles` | auth_user_id → auth.users, username (unique), email, display_name, avatar_url |
| `core_projects` | name, couple_names, wedding_date, venue, church details, kid rule (kid_rule_enabled, kid_age_limit, kid_seat_weight), budget_total, currency, budget_gift_scenarios |
| `core_project_members` | project_id, user_id → core_profiles, role (owner/editor/viewer) |
| `core_project_invites` | project_id, email, role, token, expires_at, accepted_at |
| `todo_tasks` | project_id, title, notes, due_date, status, assignee_id, sheet_row_ref, sort_order |
| `todo_tags` / `todo_task_tags` | name, color / task_id, tag_id |
| `seating_guests` | name, side, relationship, group_label, dietary, rsvp_status, plus_one_of, attends_church/banquet, church_priority/banquet_priority (A/B/C), is_young_child |
| `seating_tables` | name, capacity, shape, pos_x, pos_y |
| `seating_assignments` | guest_id (unique), table_id, seat_no |
| `seating_guest_constraints` | guest_a_id, guest_b_id, type (together/apart) |
| `volunteer_members` / `volunteer_shifts` | name, phone, role, notes / duty, start_at, end_at, location |
| `volunteer_shift_members` | shift_id, member_id (unique pair), is_checked_in, checked_in_at. A duty can have several people |
| `budget_categories` / `budget_items` / `budget_payments` | name, sort_order / category_id, name, quantity_note, estimate_cents, quoted_cents, tax_rate, status, vendor, notes / item_id, label, amount_cents, due_date, is_paid, paid_on, paid_by |
| `photoshoot_locations` / `photoshoot_location_photos` | name, address, lat, lng, maps_url, time_slot, has_permit, sort_order / storage_path |
| `sheets_links` / `sheets_sync_logs` | spreadsheet_id, tab_name, column_map / direction, status, message |

## Security: roles & RLS
RLS is enabled on **every** table. Helper functions (`security definer`):
- `core_current_profile_id()` maps `auth.uid()` to `core_profiles.id`
- `core_is_member(project_id)`, `core_can_edit(project_id)`, `core_is_owner(project_id)`

| Role | Read | Write feature data | Manage members/invites | Delete project |
|---|---|---|---|---|
| owner | ✅ | ✅ | ✅ | ✅ |
| editor | ✅ | ✅ | ❌ | ❌ |
| viewer | ✅ | ❌ | ❌ | ❌ |

Creating a project automatically makes the creator its owner (trigger). Invites are accepted through `core_accept_invite(token)`.

## Authentication
- **Username or email + password:** a username is resolved to an email through the `core_email_for_username` RPC, then `signInWithPassword`. (Trade-off: this allows username to email lookup. Acceptable for a small private app; rate-limit in middleware.)
- **Sign in with Google:** Supabase OAuth. A profile with a generated username is created on first login.
- Session cookies through `@supabase/ssr`. `src/middleware.ts` refreshes the session and guards `(app)` routes.

## Realtime
Published tables: `todo_tasks`, `seating_assignments`, `volunteer_shifts`. Clients subscribe filtered by `project_id`, and on change re-fetch through server actions so that only DTOs reach the client.

## Google Sheets
1. **Link (now):** `todo_tasks.sheet_row_ref` (e.g. `Timeline!A12`) becomes an "Open in Sheet" deep link.
2. **Sync (later):** the sheet is shared with the service account email. `/api/sheets/sync` imports rows to tasks and pushes status/date back, using `sheets_links.column_map`. Each run is written to `sheets_sync_logs`.

## Spreadsheet import/export (tasks, guests)
Files are parsed **in the browser** (`read-excel-file` for .xlsx, `papaparse` for .csv), and the template is generated there too (`write-excel-file`). Nothing is uploaded to Storage. `features/tasks/import.ts` maps headers (with aliases) and validates each row; only clean rows are sent as JSON to the `importTasks` server action. That action re-validates them with zod, creates missing tags, matches assignees by username/display name, bulk-inserts the tasks, and returns only counts and warnings.

Shared helpers live in `src/lib/spreadsheet.ts`. Guest import (`features/seating/import.ts` + `importGuests`) works the same way: it also creates missing tables, seats guests within capacity and links plus-ones by name. The seating export uses the same columns as the guest template, so an exported file re-imports cleanly. The printable plan (`/p/[id]/seating/print`) relies on `@media print` CSS and the browser's "Save as PDF", so no PDF library is needed.

## Church ceremony & guest list
`core_projects` has optional church details (`has_church`, `church_name`, `church_address`, `church_time`). Guests live in `seating_guests` with `attends_church` / `attends_banquet` (at least one must be true), exposed as `events: "church" | "banquet" | "both"`. The Guests page (`/p/[id]/guests`) works on all guests; Seating, the printable plan and the dashboard's seating tile call `listGuests(id, { banquetOnly: true })`. Making a guest church-only removes their seat. Guests are imported, bulk-edited and bulk-deleted (`deleteGuests`, cascades to seats and rules) on the Guests page; Seating only seats them.

In-app help: `components/shared/HelpTip.tsx` renders ⓘ popovers whose copy lives in `src/lib/help.ts`; opened topics are remembered in `localStorage` (`mml-help-seen`).

## Priority, kid rule and headcounts
`features/seating/headcount.ts` is the single place that turns guests into seats: `seatWeight` (young children count 0, 0.5 or 1 seat under the project's kid rule), `seatLoad`, `priorityBreakdown` and `tablesNeeded`. Table cards, floor-plan pins, auto-seat, import seating, the print view and the Guests "what if?" panel all use it.

## Budget
Money is stored in **cents** (`bigint`). An item's expected cost is its quote × (1 + tax_rate) when quoted, otherwise its estimate; "not needed" items count as zero. Balances are always quote − paid payments, never typed. Child rows (items, payments, duty assignees) are checked by triggers to belong to the same project as their parent, on top of RLS. Budget import reuses the browser-side spreadsheet flow; in a workbook the sheet whose name matches (e.g. "Budget") is used (`readSpreadsheet(file, /budget/i)`).

## Imports: validation & safety
All imports parse in the browser, then the server action re-validates with zod, checks the caller can edit, and inserts in chunks. Text that would start a spreadsheet formula (`= + - @`) is refused for volunteer and budget text, and CSV exports prefix such cells with `'` (`neutraliseFormula`), so data can't be turned into a formula when re-opened in Excel.

## Navigation
`components/layout/nav.ts` defines five groups. The sidebar shows the groups (with the open group's pages on wide screens), the phone bar shows four, and `SectionTabs` shows a group's pages as tabs at the top of the page.

## Floor plan (seating)
`seating_floorplans` holds one plan image per project (`storage_path`, pixel `width`/`height`). The image lives in the private `seating` bucket at `<project external_id>/floorplan/<uuid>.<ext>`, with the same member-read / editor-write storage policies as `photoshoot`. Table pins use `seating_tables.pos_x/pos_y` as **fractions (0–1)** of the image plus `is_placed`, so they line up at any screen size or zoom. The upload is compressed in the browser (max 2400 px) and recorded via `recordFloorplan`, which validates the path and deletes the previous file.

## Performance
- Vercel functions run in `hnd1` Tokyo (`vercel.json`), next to the Supabase database (Japan), so each query is a few ms instead of a trans-Pacific hop.
- Auth uses `supabase.auth.getClaims()` (local JWT check with asymmetric signing keys), not `getUser()`, so requests don't call the Auth server.
- `getProjectContext` loads the project and the caller's membership in one query, in parallel with the profile lookup.
- `loading.tsx` skeletons make navigation respond immediately; heavy client libraries are imported on demand.

## Deployment
- GitHub `main` deploys to production at **marrymolu.vercel.app**. PRs get preview URLs.
- Migrations: **auto-applied** by `.github/workflows/supabase-migrate.yml` when `supabase/migrations/**` changes on `main` (needs repo secrets `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_ID`). Can also be run manually from the Actions tab.
- **Env vars (Vercel):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only), `GOOGLE_SERVICE_ACCOUNT_JSON`, `CRON_SECRET`.
- Supabase Auth URL config: Site URL `https://marrymolu.vercel.app`. Redirects `https://marrymolu.vercel.app/**` and `https://*-<team>.vercel.app/**`.

## Operations
- **Keep-alive:** a daily Vercel Cron hits `/api/cron/keepalive` (a cheap query) so the free Supabase project isn't paused after 7 idle days.
- **Backups:** a weekly GitHub Action runs `pg_dump` and stores it as a private artifact. The free tier has no point-in-time recovery.
- **Day-of fallback:** CSV/PDF export of the seating chart and volunteer run sheet.
