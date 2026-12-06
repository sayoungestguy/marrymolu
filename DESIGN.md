# MarryMoLu: Design System

## Principles
1. **Soft and elegant, but practical.** Romantic palette, utilitarian layouts.
2. **Mobile-first.** Design for a phone at a noisy venue, then scale up.
3. **Legible anywhere.** High contrast, large type, works in sunlight and dim halls.
4. **Touch-friendly.** Minimum 44×44 px targets. Every drag action has a tap alternative.

## Colour tokens
Defined in `src/app/globals.css` (`@theme`). Use as Tailwind classes (`bg-primary`, `text-muted`…).

| Token | Light | Dark | Use |
|---|---|---|---|
| `primary` (Dusty Rose) | `#C97B84` | same | Primary buttons, active nav, countdown |
| `primary-foreground` | `#FFFFFF` | same | Text on primary |
| `secondary` (Sage) | `#8FA998` | same | Success, done tasks, checked-in volunteers |
| `accent` (Champagne Gold) | `#D4B483` | same | Highlights, badges, "today" markers |
| `background` (Ivory) | `#FBF8F4` | `#1E1B1C` | App background |
| `surface` | `#FFFFFF` | `#2A2627` | Cards, sheets, dialogs |
| `foreground` (Charcoal) | `#2E2A2B` | `#F5F0EB` | Body text |
| `muted` | `#8A8285` | `#B3AAAD` | Secondary text, placeholders |
| `danger` | `#C0392B` | same | Overdue, destructive actions |

**Tag colours** (8 pastels, stored as names in `todo_tags.color`): rose, sage, gold, lavender, sky, peach, mint, stone.

## Typography
| Role | Font | Size (mobile / desktop) |
|---|---|---|
| Display / logo | Playfair Display (`font-display`) | 36 / 48 px |
| H1 | Playfair Display | 28 / 32 px |
| H2 | Inter semibold | 20 / 22 px |
| Body | Inter (`font-sans`) | 16 px (never below 16 on inputs, which prevents iOS zoom) |
| Caption | Inter | 13 px, `text-muted` |

## Shape & elevation
- Radius: cards and buttons `rounded-2xl`, chips `rounded-full`, inputs `rounded-xl`.
- Shadows: `shadow-sm` on cards, `shadow-lg` only on dragged items and dialogs.
- Spacing scale: Tailwind default. Page padding `p-4` (mobile), `p-8` (desktop).

## Components
Built on **shadcn/ui** (copied into `src/components/ui`) and themed with the tokens above. Icons: **lucide-react**.
- `Countdown`: big numerals in `font-display text-primary`, days / hours / minutes.
- `TagChip`: pastel background, dark text, removable with an ×.
- `TaskRow`: checkbox, title, due date, tag chips, assignee avatar. Swipe actions on mobile.
- `GuestChip`: draggable, coloured left border by side (rose = bride, sage = groom, gold = both).
- `TableCard`: round or rect, shows `seated/capacity`, turns `danger` when over capacity.
- `EmptyState`: illustration, one sentence, one primary action.

## Layout
| Breakpoint | Navigation | Content |
|---|---|---|
| Phone (< 768 px) | Bottom tab bar: Dashboard · Tasks · Seating · Volunteers · More | Single column. Dialogs are full-height bottom sheets |
| Tablet (768–1279 px) | Collapsible left sidebar (icons) | Two-pane where useful (guest list + table canvas) |
| Desktop (≥ 1280 px) | Expanded sidebar with labels | Multi-column dashboard grid |

## Interaction patterns
- **Seating:** drag guest → table (dnd-kit pointer + touch sensors). On phones, *tap a guest → tap a table* as well. Recommendations show as a preview with **Apply / Discard**.
- **Viewer role:** edit controls are hidden, not disabled. A small "View only" badge sits in the header.
- **Realtime:** remote changes flash briefly in `accent`.
- **Destructive actions:** confirm dialog plus a 5-second undo toast.

## Accessibility
- WCAG AA contrast. White on `primary` meets AA at large and bold sizes; use charcoal text on light tints elsewhere.
- Full keyboard support for drag and drop (dnd-kit keyboard sensor).
- Respect `prefers-reduced-motion` and `prefers-color-scheme`.
