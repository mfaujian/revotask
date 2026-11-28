# Contrast check (T-WEB-14, AC-NFR-UX-003.5, design 8.15)

Computed 2026-11-29 with the WCAG relative-luminance formula from the `oklch` values in
the installed `tailwindcss/theme.css`. The pairs were collected by searching the colour classes in
`frontend/app` and `frontend/components`. The app has one light theme.

## Text (4.5:1, applied to large text too)
| Foreground | Background | Used for | Ratio | Minimum | Result |
|---|---|---|---|---|---|
| slate-900 | white | body text, headings, secondary buttons, inputs | 17.84:1 | 4.5:1 | Pass |
| slate-900 | slate-50 | column and skeleton surfaces | 17.05:1 | 4.5:1 | Pass |
| slate-900 | slate-100 | hovered secondary button, neutral badge, banners | 16.28:1 | 4.5:1 | Pass |
| slate-900 | blue-50 | highlighted drop-target column | 16.37:1 | 4.5:1 | Pass |
| slate-900 | amber-100 | column title in the WIP header | 16.03:1 | 4.5:1 | Pass |
| slate-700 | white | secondary text | 10.34:1 | 4.5:1 | Pass |
| slate-700 | slate-50 | secondary text on a column | 9.88:1 | 4.5:1 | Pass |
| slate-700 | blue-50 | secondary text on a drop-target column | 9.49:1 | 4.5:1 | Pass |
| slate-700 | amber-100 | card count in the WIP header | 9.29:1 | 4.5:1 | Pass |
| white | blue-700 | primary button | 6.82:1 | 4.5:1 | Pass |
| white | blue-800 | primary button, hover | 8.84:1 | 4.5:1 | Pass |
| white | red-700 | destructive button | 6.42:1 | 4.5:1 | Pass |
| white | red-800 | destructive button, hover | 8.37:1 | 4.5:1 | Pass |
| blue-700 | white | text links | 6.82:1 | 4.5:1 | Pass |
| blue-900 | white | Next Up label | 10.40:1 | 4.5:1 | Pass |
| blue-900 | blue-100 | info badge | 8.53:1 | 4.5:1 | Pass |
| amber-900 | amber-100 | warning badge | 8.17:1 | 4.5:1 | Pass |
| red-900 | red-100 | danger badge | 8.24:1 | 4.5:1 | Pass |
| green-900 | green-100 | success badge | 8.25:1 | 4.5:1 | Pass |
| red-700 | white | field error text | 6.42:1 | 4.5:1 | Pass |
| red-900 | white | field error text | 10.06:1 | 4.5:1 | Pass |
| red-900 | red-50 | error panel | 9.21:1 | 4.5:1 | Pass |

## Interface components (3:1)
| Foreground | Background | Used for | Ratio | Minimum | Result |
|---|---|---|---|---|---|
| slate-500 | white | input and secondary-button borders | 4.77:1 | 3.0:1 | Pass |
| slate-500 | slate-50 | control borders on a column | 4.55:1 | 3.0:1 | Pass |
| blue-700 | white | focus ring, Next Up border | 6.82:1 | 3.0:1 | Pass |
| blue-700 | slate-50 | focus ring on a column | 6.52:1 | 3.0:1 | Pass |
| blue-700 | blue-50 | drop-target border and ring | 6.26:1 | 3.0:1 | Pass |

## Not measured against a minimum
- Disabled controls (shown at 60% opacity): WCAG exempts inactive components.
- Decorative separators (`slate-300` card and panel borders, the `slate-400` dashed empty-state box)
  and loading skeleton blocks: no information depends on them. Badges have no border; their text is
  measured above. The `amber-600` WIP header border repeats the "WIP limit exceeded" badge text.

## Result
Every measured pair meets its minimum.

## Local layout check (observed 2026-11-29)
Headless Chrome measured the production build against a local API stub at 375, 768 and 1280 px, on
all six pages, the open panels and the card, column and board dialogs. The AI assistant reviewed
screenshots. This is not a human manual check. T-VER-05 repeats it on the deployed application.
Raw output: `docs/evidence/browser-checks/layout-audit-local.txt`. Screenshots:
`docs/evidence/browser-checks/layout-local/`.
- No horizontal page scroll at any width. At 375 and 768 px the board strip scrolls; at 1280 px the
  three sample columns fit. Columns are 288 px (18 rem) wide.
- After the V-011 fix, no measured control is smaller than 44 by 44 px, and no input lacks a label.
- Found and fixed: dark-scheme contrast (V-010) and two small links (V-011).
