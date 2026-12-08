# MarryMoLu: Design System

> **Mockups:** every page is mocked up in [`mockup/`](./mockup/README.md). Open `mockup/index.html`.
>
> **Reference:** the palette, fonts and "wedding arch" countdown come from the couple's own planner (*Shen An & Joanne Wedding Planner*): forest green and plum-rose, with Cormorant Garamond and Karla. The base was later warmed to a cream background so the greens and pinks read as complementary accents.

## Principles
1. **Elegant, but practical.** A garden-wedding palette with utilitarian layouts.
2. **Mobile-first.** Design for a phone at a noisy venue, then scale up.
3. **Legible anywhere.** High contrast and large type that work in sunlight and in dim banquet halls.
4. **Touch-friendly.** Targets at least 44×44 px. Every drag action has a tap alternative.

## Colour tokens
Defined in `src/app/globals.css` and `mockup/assets/styles.css`. Use as Tailwind classes (`bg-primary`, `text-accent`, `border-line`…).

| Token | Light | Dark | Use |
|---|---|---|---|
| `background` (warm cream) | `#F8F2E7` | `#1A1714` | App background |
| `surface` (ivory) | `#FFFCF6` | `#24201B` | Cards, lists, inputs |
| `foreground` (warm ink) | `#2B2620` | `#F1EADF` | Body text; pressed filter pills |
| `muted` | `#6E6457` | `#B4A898` | Secondary text, labels |
| `line` | `#E6DCCB` | `#3A332B` | Borders, row dividers |
| `primary` (forest green) | `#1F4A41` | `#2A5A4E` | Arch countdown, active nav, groom side, seating tables |
| `primary-foreground` | `#F4F8F5` | `#F4F8F5` | Text on primary |
| `accent` (plum-rose) | `#962F55` | `#E58AAB` | Primary buttons, progress fill, overdue, links, bride side |
| `accent-foreground` | `#FFFFFF` | `#2A0A16` | Text on accent |
| `blush` (soft pink) | `#F4DDE3` | `#4A2633` | Progress track, View-only badge, highlights, import result |
| `danger` | `#B3261E` | `#F2B8B5` | Destructive actions only |

**Tag colours** (stored as names in `todo_tags.color`), tuned to sit with green and plum:

| Name | Background / text | Name | Background / text |
|---|---|---|---|
| rose | `#F4DBE4` / `#6E2241` | sky | `#D9E8F2` / `#234A66` |
| sage | `#DBE8E1` / `#234A3E` | peach | `#F8E0D2` / `#6F3B1F` |
| gold | `#F1E6CF` / `#634A1C` | mint | `#D6EFE6` / `#1F5646` |
| lavender | `#E6E0F1` / `#463A6B` | stone | `#E5E8E6` / `#3D4744` |

Seating sides: **bride** = accent, **groom** = primary, **both** = gold `#B8954F` (used as a 4px left border on guest chips).

## Typography
| Role | Font | Size (mobile / desktop) |
|---|---|---|
| Wordmark | Cormorant Garamond *italic* 500 | 28 / 40 px |
| Couple names | Cormorant Garamond *italic* 500 | 30 px |
| Arch day count | Cormorant Garamond 600 | 104 px (72 px compact) |
| H1 | Cormorant Garamond 600 | 35 px |
| H2 | Cormorant Garamond 600 | 24 px |
| Stat numbers | Cormorant Garamond 600 | 38 px |
| Body | Karla 400/500/700 | 16 px (never below 16 on inputs, which prevents iOS zoom) |
| Caption / meta | Karla | 13–14 px, `muted` |

- Load both from Google Fonts (`next/font/google` in the app).
- **Always use lining numerals** (`font-feature-settings: "lnum"`). Cormorant's default old-style figures make "12" look like "I2" and "T1" look like "TI". The `font` shorthand resets this, so set it globally.
- Use tabular numerals for the countdown and stats.

## Shape & elevation
- Radius: cards and lists 12px, inputs and buttons 8px, chips and pills full. **Arch:** `999px 999px 14px 14px`.
- Borders over shadows: cards use a 1px `line` border. List rows are split by 1px `line` dividers. Shadows only on toasts, dialogs and dragged items.
- Spacing: page padding 16px (phone) and 32px (≥ 768px). 16px between cards.

## Components
- **Arch countdown** *(signature)*: a forest `primary` arch with the couple's names in italic, a huge day count, "days to go", and "N weeks, N days · weekday, date". States: no date ("Choose your date"), today ("♥ Today is the day!"), after ("N days married"). Used on the dashboard and the invite page.
- **Buttons:** primary = `accent` fill; `forest` variant = `primary` fill (for "Suggest seating"); ghost = `line` border; danger = `danger` text and border.
- **Filter pills:** outline; pressed = `foreground` fill with `background` text. **Segmented control** for view switches (By month / List).
- **Checklist row:** checkbox (`accent`), title, meta line (due date, tags, assignee, "↗ Sheet"), inline Edit / Remove. Done rows are struck through and `muted`. Overdue dates are `accent` bold.
- **Month section:** H2 month name plus a status line ("Finish by …", "2 overdue", "All done").
- **Progress bar:** 8px, `line` track, `accent` fill.
- **Stat tile:** card, big Cormorant number, `muted` label. Overdue tile number in `accent`.
- **Tag chip:** pastel fill (table above), 12px text.
- **Undo toast:** `foreground` fill, sits above the bottom nav, shown for 6 seconds.
- **Guest chip** (seating): draggable, 4px left border by side, relationship on the right. Selected = 2px `accent` outline.
- **Table card** (seating): a circle with a `primary` outline and the table name, `seated / capacity`, and a guest list. Over capacity turns the circle `accent`. Drop target = dashed `accent` border.
- **Suggestion banner:** tinted `primary` card with Apply / Discard.
- **Run-sheet row** (volunteers): time (Cormorant), avatar, name · duty, location, `tel:` link, check-in pill (on = `primary`). An unassigned duty shows "Unassigned" in `accent` and an Assign button.
- **Route stop** (photoshoot): a numbered `accent` circle, then a card with name, time slot, permit tag, Maps link and photo thumbnails.

## Layout
| Breakpoint | Navigation | Content |
|---|---|---|
| Phone (< 768 px) | Bottom tab bar: Home · Tasks · Seating · Helpers · Photos. Settings via the page header | Single column. Dialogs are bottom sheets |
| Tablet / desktop (≥ 768 px) | Left sidebar (232px): wordmark, project name and role, nav, All projects, Log out. Active item = `primary` fill | Max width 1040px (seating 1200px). Dashboard puts the arch beside the stats |

## Interaction patterns
- **Seating:** drag guest → table (dnd-kit pointer, touch and keyboard sensors). On phones, *tap a guest → tap a table*. "Suggest seating" shows a preview banner before applying.
- **Viewer role:** edit controls are hidden, not disabled. A "View only" badge appears.
- **Realtime:** remote changes flash briefly with an `accent` tint.
- **Destructive actions:** a confirm step and the undo toast.

## Accessibility
- WCAG AA contrast: forest/ink on cream and white on plum both pass. In dark mode, the accent switches to light pink with dark text.
- Full keyboard support, including drag and drop. Visible 2px `accent` focus ring.
- Respect `prefers-reduced-motion` and `prefers-color-scheme`.

### Floor-plan table pin
A round pin on the venue plan showing the table number (Cormorant) and `seated/capacity`, with a 44 px minimum tap target. Fill shows occupancy: **empty** surface with a faint forest ring, **some seats** blush, **full** forest, **over capacity** plum. It grows with a plum ring when it's a drop target or a guest is selected. Place mode uses a crosshair cursor and a "Tap the plan where Table N is" banner.
