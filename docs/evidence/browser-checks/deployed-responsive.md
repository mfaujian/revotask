# T-VER-05: responsive check of the deployed application

- **Application:** https://revotask-three.vercel.app (frontend from commit `7360d21`), API from `cc6b0fe`.
- **How:** an automated script in Playwright's bundled Chromium measured the live pages, then Claude
  reviewed the screenshots. 768 px and 375 px used touch emulation. **This is not a human check:
  no physical phone or tablet, and no browser other than Chromium, was used.**
- **Data:** synthetic accounts (`demo-…@example.test`) and boards named `[TEST] …`, created
  through the API. The notification badge counts two events caused by the second user: an
  assignment and a comment.

## What was measured

For each of the six pages at 1280, 768 and 375 px, and for the members panel, analytics panel,
notification panel and card dialog: horizontal page overflow, links, buttons and form fields
smaller than 44 by 44 px, and, with touch emulation, controls that stay invisible without hover.

## Observations

- No page overflow, no undersized control and no hover-only control was measured (30 of 30 checks).
- At 768 and 375 px the board strip scrolls sideways and keeps 288 px columns. At 375 px the
  strip scrolled 677 px while the page stayed at 0.
- At 1280 px a card dragged to another column showed the highlighted drop target, saved with
  status 200 and stayed there after a reload. Headless Chromium does not draw the drag preview,
  so screenshot 08 shows the highlight only.
- Native HTML5 drag-and-drop is not a touch gesture in every mobile browser. The "Move to column"
  control in the card dialog is the alternative. This run did not move a card by touch.
- The browser console reported no errors.
- **Defect found and fixed:** the analytics panel said "1 comments". Fixed in `7360d21` with a
  regression test, redeployed, and the whole check and the Playwright suite were run again.

## Screenshots (`docs/screenshots/`)

`05` login, `06` dashboard, `07` board with cards (desktop), `08` drag-and-drop, `09` WIP badge,
`10` card dialog with comments, `11` members panel, `12` My Tasks with Next Up, `13` notification
badge and list, `14` profile, `15` analytics, `16` board at 375 px, `17` board at 768 px.

The colour pairs are in `docs/evidence/contrast-check.md`. No value was left pending there.

## Script output

```text
app: https://revotask-three.vercel.app
synthetic accounts: demo-owner-80e098@example.test and demo-teammate-80e098@example.test
seeded board '[TEST] Product launch demo'; owner unread notifications created by the teammate: 2

== 1280px (mouse)
  PASS P1 /register: page overflow 0px | controls 5 | under 44px 0
  PASS P2 /login: page overflow 0px | controls 4 | under 44px 0
  PASS P3 /: page overflow 0px | controls 8 | under 44px 0
  PASS P4 /boards/[id]: page overflow 0px | controls 32 | under 44px 0 | board strip scrolls sideways: false, column width 288px
  PASS P5 /my-tasks: page overflow 0px | controls 12 | under 44px 0
  PASS P6 /profile: page overflow 0px | controls 9 | under 44px 0
  drag-and-drop drop request status: 200
  PASS dragged card is still in the target column after a reload
  PASS members panel open: page overflow 0px | controls 34 | under 44px 0 | board strip scrolls sideways: false, column width 288px
  PASS analytics panel open: page overflow 0px | controls 32 | under 44px 0 | board strip scrolls sideways: false, column width 288px
  PASS notification panel open: page overflow 0px | controls 34 | under 44px 0 | board strip scrolls sideways: false, column width 288px
  PASS card detail dialog: page overflow 0px | controls 15 | under 44px 0 | board strip scrolls sideways: false, column width 288px

== 768px (touch emulation)
  PASS P1 /register: page overflow 0px | controls 5 | under 44px 0 | invisible without hover 0
  PASS P2 /login: page overflow 0px | controls 4 | under 44px 0 | invisible without hover 0
  PASS P3 /: page overflow 0px | controls 8 | under 44px 0 | invisible without hover 0
  PASS P4 /boards/[id]: page overflow 0px | controls 32 | under 44px 0 | invisible without hover 0 | board strip scrolls sideways: true, column width 288px
  PASS P5 /my-tasks: page overflow 0px | controls 12 | under 44px 0 | invisible without hover 0
  PASS P6 /profile: page overflow 0px | controls 9 | under 44px 0 | invisible without hover 0
  PASS members panel open: page overflow 0px | controls 34 | under 44px 0 | invisible without hover 0 | board strip scrolls sideways: true, column width 288px
  PASS analytics panel open: page overflow 0px | controls 32 | under 44px 0 | invisible without hover 0 | board strip scrolls sideways: true, column width 288px
  PASS notification panel open: page overflow 0px | controls 34 | under 44px 0 | invisible without hover 0 | board strip scrolls sideways: true, column width 288px
  PASS card detail dialog: page overflow 0px | controls 15 | under 44px 0 | invisible without hover 0 | board strip scrolls sideways: true, column width 288px

== 375px (touch emulation)
  PASS P1 /register: page overflow 0px | controls 5 | under 44px 0 | invisible without hover 0
  PASS P2 /login: page overflow 0px | controls 4 | under 44px 0 | invisible without hover 0
  PASS P3 /: page overflow 0px | controls 8 | under 44px 0 | invisible without hover 0
  PASS P4 /boards/[id]: page overflow 0px | controls 32 | under 44px 0 | invisible without hover 0 | board strip scrolls sideways: true, column width 288px
  PASS P5 /my-tasks: page overflow 0px | controls 12 | under 44px 0 | invisible without hover 0
  PASS P6 /profile: page overflow 0px | controls 9 | under 44px 0 | invisible without hover 0
  PASS members panel open: page overflow 0px | controls 34 | under 44px 0 | invisible without hover 0 | board strip scrolls sideways: true, column width 288px
  PASS analytics panel open: page overflow 0px | controls 32 | under 44px 0 | invisible without hover 0 | board strip scrolls sideways: true, column width 288px
  PASS notification panel open: page overflow 0px | controls 34 | under 44px 0 | invisible without hover 0 | board strip scrolls sideways: true, column width 288px
  PASS card detail dialog: page overflow 0px | controls 15 | under 44px 0 | invisible without hover 0 | board strip scrolls sideways: true, column width 288px
  board strip scroll position after scrolling: 677px | page scrollX: 0

browser console errors: 0 []
RESULT: no layout, target-size or hover problem measured
```

## Repeat after the revision (2026-11-30)

- **Application:** frontend from commit `91c8352`, API from `cc6b0fe`. The later commit `ce25a2f`
  changes only the letters in the profile avatar.
- **How:** the same kind of automated Chromium script, with touch emulation at 768 px and 375 px.
  **Not a human check, and no browser other than Chromium.**
- **Result:** 30 of 30 checks with no finding: the six pages at three widths, plus the members,
  analytics and notification panels and the card dialog at three widths. A check fails on
  horizontal page overflow, a link, button or field under 44 by 44 px, or a link or button that
  is invisible. The browser reported no console error and no HTTP response of 400 or above.
- A mouse drag saved with status 200 and the card stayed in its new column after a reload.
- Screenshots `05` to `17` and `19` were captured again with synthetic data (`14` from commit
  `ce25a2f`). `18` shows the committed Playwright report.

