# Plan — 066 tabbed layout

Working file for `feature/066-tabbed-layout`; deleted before merge.

## Approach

The engine and every existing component stay. The change is to the shell
around them: the `RetirementCalculator` render is split into five tab
bodies, built from the blocks it already renders, and new module-level,
memoised pieces are added for navigation and live results.

## Steps

1. **Module-level shell** (above `RetirementCalculator`):
   - `parseRoute()` / `useRoute()`: `#plan|you|spending|charts|explore`
     and `#explore/<tool>`; unknown or auth hashes read as Plan;
     `navigate()` pushes a history entry, so Back works.
   - `useIsWide()`: `matchMedia('(min-width: 1024px)')`.
   - `CardsContext` + `useCardState()`: phone = one open card id
     (starts empty on every tab change); wide = closed ids remembered in
     the existing `COLLAPSED_SECTIONS` / `SECTIONS_KEY`. `InputSection`
     reads it; `forceOpen` becomes `warn` (amber marker, no auto-open).
   - `TabBar` (bottom on phone, sidebar on wide), `ResultsBar`,
     `ResultsSheet`, `ResultsSummary`, `MiniSavingsChart` (inline SVG).
   - `locateAnchor(anchorId)` maps an assumption / warning anchor to
     `{ tab, person, card }`.
2. **Main render**: header (brand, Simple | Advanced, ⚙ Data with Reset);
   global notices; then the active tab only:
   - Plan: warnings, verdict, assumptions, summary cards, couple cards,
     Living Standard.
   - You: person switcher (+ Partner / remove), "Ages & retirement"
     card plus `PersonInputs` cards for the active person.
   - Spending: living costs, (Adv) phases & one-offs, mortgage, (Adv)
     home & downsizing, inflation & risk, as cards.
   - Charts: wealth, income + tax line + tax notes.
   - Explore: tiles; `#explore/<tool>` opens a tool view; Report opens
     the print view; "How we calculate this" last.
   - Remove `JumpNav`, the sticky banner and the scroll listener.
3. **Field jumps**: `AssumptionsPanel` and warning links call one
   `goToAnchor()` — switch tab/person, open the card, then scroll and
   highlight once the field exists.
4. **Look**: income as the dominant Plan figure; card styling; CSS for
   the bars/sheet/sidebar in the inline style block, with `.dark`
   overrides; Tailwind rebuild for new utilities.
5. **Test**: `node tests/*.js|mjs`; Playwright at 390 px and 1280 px,
   light and dark, single and couple, Simple and Advanced: every tab,
   Back, assumption links, warning links, cards, sheet, tools, report,
   320 px no horizontal scroll, no console errors.
6. **Docs**: `TOOL_DOCUMENTATION.md` §3.1, §3.2, §3.4, §3.15, §3.17,
   §5.2, §5.3, §5.4; `CHANGELOG.md`; `USER_CHANGELOG` v30; `sw.js` and
   `APP_VERSION` v30; move the intent to `done/`; delete this file.
