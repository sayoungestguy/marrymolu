# CLAUDE.md: Agent instructions for MarryMoLu

Read `ARCHITECTURE.md` and `DESIGN.md` before making non-trivial changes.

## Commands
- `npm run dev`: local dev server
- `npm run build`: production build (must pass before committing)
- `npm run lint` / `npm run typecheck`
- `npm test`: Vitest unit tests
- `npx supabase migration new <verb>_<object>`: new migration. `npx supabase db push`: apply.

## Hard rules
1. **Never expose internal `id` or FK columns to the client.** Use `external_id` in URLs, params and responses. Map DB rows to DTOs in `src/features/<domain>/types.ts` and cover each mapper with `assertNoInternalIds` (`src/lib/dto.ts`).
2. **Table naming:** `<feature>_<function>` (e.g. `seating_guests`). Every new table gets: `id bigint identity PK`, `external_id uuid unique`, `project_id` (if project-scoped), `created_at`, `updated_at` + trigger, `created_by`.
3. **RLS on every new table.** Use `core_is_member` for select and `core_can_edit` for write. Policy names follow `<table>_<action>_<who>`.
4. **Never edit an applied migration.** Add a new one. Merging to `main` deploys migrations to production automatically, so test them locally first.
5. **Mobile-first.** Every UI must work at 375 px width with touch. Any drag interaction needs a tap alternative. Inputs ≥ 16 px.
6. **Use design tokens** (`bg-primary`, `text-muted`…), not raw hex values.
7. **Viewer role:** hide edit controls in the UI, but rely on RLS for enforcement.
8. **No secrets in code.** Use env vars (see `.env.example`). `SUPABASE_SERVICE_ROLE_KEY` is server-only.
9. Validate all server-action input with zod (`features/<domain>/schema.ts`).

## Where things go
- Routes: `src/app/(app)/p/[projectExternalId]/<feature>/page.tsx`
- Domain logic: `src/features/<domain>/{actions,queries,schema,types}.ts`
- Shared UI: `src/components/{ui,layout,shared}`

## Tracking work
- When you finish a user story, set its status to **Done** in `USER_STORY.md`. When you add scope, add a new story (next ID in that feature's series).
- Put new ideas in the **Enhancements** section of `USER_STORY.md`.
- `README.md` is a product pitch. Don't add phase or progress status to it.
