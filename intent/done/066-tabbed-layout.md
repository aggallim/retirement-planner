# 066 — Tabbed layout: tabs, folding cards and a live results bar

## Status

Requested by the owner on 2026-12-08, after mobile users said the app is
too long for one page. Four layouts were mocked up on a design canvas;
the owner chose option 4 (tabs, a pinned results bar and folding cards,
combined) and the design below was settled by grilling the same day.

## What's wrong

The whole app is one long page. On a phone (iPhone 13, 390 × 844) Simple
mode measures about 9,000 px, roughly 11 screens; Advanced mode is
longer. The headline result sits about 1,700 px down and the charts
start around 6,200 px, so changing an input near the top means
scrolling four or five screens to see its effect. The "Jump to" menu,
the sticky summary banner and the collapsible sections (intent 061)
were patches on that problem; feedback says they aren't enough.

## What's wanted

A restructure of the UI into tabs. **Every existing feature stays**,
and the calculation engine and its outputs do not change. This is a
change to layout, navigation and look only.

### Navigation

- Five tabs: **Plan**, **You** (labelled **You two** when there is a
  partner), **Spending**, **Charts**, **Explore**.
- Below 1024 px wide: a bottom tab bar. From 1024 px: a left sidebar.
  Portrait tablets get the phone layout.
- The current tab is in the URL hash (`#plan`, `#you`, `#spending`,
  `#charts`, `#explore`), and each Explore tool has its own
  (`#explore/scenarios` etc.). Back returns to the previous tab or to
  the Explore grid; links open a tab or tool directly. A link to an
  Advanced tool in Simple mode falls back to the Explore grid. The hash
  routing must not interfere with the sign-in returns that use
  `?code=` and `?token_hash=`.
- With no hash, the app always opens on **Plan**. A first visit shows
  Quick start as today, then lands on Plan.
- **Removed:** the "Jump to" menu and the sticky summary banner. The
  tabs and the results bar replace them.

### Header

The app name, a small **Simple | Advanced** switch (kept visible because
it changes what every tab shows) and **⚙ Data**. **Reset** moves into
⚙ Data. **Add a partner** moves to the You tab's person switcher
("+ Partner"); removing a partner stays possible from there.

### Tab contents

- **Plan:** everything in today's results area: the "Can I retire?"
  verdict with the supportable retirement age, warnings, "Your
  projection assumes…", the summary cards (with "Explain this") and the
  Living Standard gauge.
  - Each assumption link switches to the tab (and, in couple mode, the
    person) that holds the input, opens its card, scrolls to the field
    and briefly highlights it, as the links do today.
  - "See how we calculate this" goes to Explore's "How we calculate
    this".
- **You:** per-person cards only: ages and retirement (with take-home
  pay in couple mode), savings, pension, Defined Benefit pension, State
  Pension and inheritance. In couple mode a person switcher at the top
  shows one person's cards at a time; names stay editable.
- **Spending:** everything shared by the household: living costs
  (annual expenses, healthcare), mortgage and home, inflation and risk;
  in Advanced, spending phases, one-off costs and Home & downsizing.
- **Charts:** the Wealth Projection and the Retirement Income vs
  Expenses chart, stacked, with the lifetime tax line and Tax notes
  under the income chart.
- **Explore:** a grid of tiles: What if…?, What matters most, then (in
  Advanced only, hidden in Simple as today) Scenarios, Varied returns,
  Pension/ISA/cash?, Bridge to State Pension and Report (PDF), and last
  **How we calculate this**. Tapping a tile opens that tool full-screen
  with a back arrow. Report still opens the print view as today. Tools
  still compute only while open.

### Folding cards (You and Spending)

- Each input group is a card that shows a one-line summary when closed
  (as intent 061's collapsible groups do).
- Phone layout: one card open at a time, and every tab opens with all
  cards closed. Desktop layout: cards open independently, and their
  open/closed state is remembered on the device.
- Warnings no longer open cards by themselves. A closed card with an
  inline warning shows an amber marker by its summary, and the Plan tab
  shows a count badge. The warning banner's link to a field still
  switches tab, opens the card and focuses the field.

### Live results

- **Phone layout:** a results bar above the tab bar on every tab except
  Plan, showing income after tax, pot and the Living Standard band,
  updating live. Tapping it opens a summary sheet (income, band, pot,
  how long the money lasts) with "Go to your plan".
- **Desktop layout:** You and Spending get a results column on the
  right, which stays in view while inputs scroll: the same summary plus
  a small savings-over-time chart. Charts and Explore use the full
  width.

### Look

A refresh within the existing brand (intent 056: ink and marigold,
Fraunces and Inter Tight, teal for the partner); no new palette or
type. The income figure is the dominant number on Plan; cards are
cleaner and more consistent. On the phone layout each slider input
becomes a label row with an editable value, and a full-width slider
underneath (both ways of setting a value stay). Dark mode is restyled
to match.

## Constraints

- No feature is lost, in either mode, for one person or a couple.
  Export/import, scenarios, share with AI, the report, the feedback
  link, accounts and sign-in, What's new, the multi-tab notice, Reset
  with Undo, clamp hints and changed-from-default markers all keep
  working.
- The engine (`ENGINE-EXTRACT` spans) is not touched; the regression
  baseline must not change.
- Performance rules in `docs/TOOL_DOCUMENTATION.md` §5.3: new
  components (tab shell, cards, results bar, sheet) live at module
  level, memoised, with stable handlers.
- Accessibility: real buttons and links, the tab bar as navigation with
  the current tab marked, 44 px touch targets, keyboard use, focus moved
  sensibly on tab change, the sheet closable with Esc. No horizontal
  scroll at 320 px.
- One intent, one PR, built in tested steps on the branch.

## Out of scope

- Any change to calculations, reference figures or the export format.
- A new brand identity.
- An edit-in-place sheet for assumptions (links go to the input
  instead).
