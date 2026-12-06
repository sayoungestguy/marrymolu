# MarryMoLu mockups

Static HTML mockups of every page, built from [`DESIGN.md`](../DESIGN.md). They need no build step.

**Open:** double-click `index.html`, or serve the folder:
```bash
npx serve mockup
```
`index.html` shows each page in a phone frame (390px) and a desktop frame (1280px). Use the **Light / dark** button to switch themes. Add `?theme=dark` to any page URL to force dark mode.

| Page | File | Status |
|---|---|---|
| Log in / Sign up / Reset password | `login.html`, `signup.html`, `reset-password.html` | Built |
| Projects | `projects.html` | Built |
| Invite | `invite.html` | Built |
| Dashboard (arch countdown) | `dashboard.html` | Built |
| Tasks | `tasks.html` | Built |
| Settings | `settings.html` | Built |
| Seating | `seating.html` | Planned |
| Volunteers | `volunteers.html` | Planned |
| Photoshoot | `photoshoot.html` | Planned |

- `assets/styles.css` holds the design tokens and components. Keep it in sync with `src/app/globals.css`.
- `assets/shell.js` draws the sidebar (≥ 768px) and the bottom tab bar (phones).
- The sample data is made up.
