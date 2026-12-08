# Changelog

All notable changes to the UK Retirement Planner, most recent first. Each
entry names the requirement it implements (`intent/NNN-slug.md`, moved to
`intent/done/` once shipped — plus `spec/NNN-slug.md` for requirements
before 024, when the lifecycle still used a spec step).

This file is the complete change history — both what shipped and, for a
non-trivial calculation change, why — in one place.


## 2026-12-08 — Surplus income reinvested; inheritance within the ISA allowance (067)

- Implements `intent/067-surplus-and-inheritance.md`, from an independent
  review of a plan's "Share with your AI assistant" export.
- **Surplus reinvested.** The 4%-rule pension draw is fixed whatever the
  household spends, so when guaranteed income plus that draw, after tax,
  was more than spending, the excess vanished. Plans with a large pension
  understated what was left and could show the money running out too
  early. Now each person's share goes into their S&S ISA up to the £20,000
  allowance left that year, and the rest into a new General investments
  pot in their other savings (S&S ISA growth rate, growth Monte Carlo
  shock). Rows gain `surplusReinvested` when used. A still-working
  partner's unneeded pay stays unsaved, as before.
- **Inheritance.** Now added to the S&S ISA only up to the allowance left
  that year; the rest goes into General investments. Before, the whole
  amount went into the ISA.
- **Headline income in one year's pounds.** An earlier retiree's first-year
  pension and savings income is now raised with inflation to the year
  everyone is retired, and the pension part reads the pot when it opens.
- **Docs.** §7 now lists the lack of a death event (the shorter-lived
  person's income and tax run to the plan end) and untaxed General
  investments growth.
- The individual-mode regression baseline is unchanged. Two
  `findSupportableDelta` test scenarios had spending below the 4% draw and
  only failed because of the lost surplus; their spending is now £4,000.

## 2026-12-08 — Tabbed layout with folding cards and live results (066)

- Implements `intent/066-tabbed-layout.md`, from mobile feedback that the
  single page was too long to find things on.
- **Tabs.** Plan, You (You two), Spending, Charts and Explore, routed by
  the URL hash (`#explore/<tool>` for tools) so Back works. A bottom bar
  below 1024px, a left sidebar above. No hash always opens Plan.
- **Cards.** Every input group is a folding card with a closed-state
  summary and an amber warning marker. One open at a time on phones, all
  closed on each tab; independent and remembered on wide screens.
- **Live results.** A results bar and summary sheet on phones (not on
  Plan); a results column with a small savings chart on You and Spending
  on wide screens.
- **Moves.** A person switcher replaces side-by-side panels; What if, What
  matters most, Advanced tools, Report and How we calculate this are
  Explore tiles; Reset is in ⚙ Data; "Jump to" and the sticky banner are
  removed. Assumption and warning links switch tab and person, open the
  card and focus the field.
- **Look.** Income after tax is the lead figure on Plan; refreshed card,
  tab and dark-mode styling within the existing brand.
- No engine change: all engine tests and the regression baseline pass.


## 2026-12-08 — Count spending that nothing pays for (065)

- Implements `intent/065-unfunded-spending.md`, a calculation bug fix found
  while testing 064.
- **Why:** spending left after the last savings tier was silently dropped,
  and "money runs out" only checked balances. A pension that was growing,
  or not yet open, kept plans "on track" while spending went unpaid
  (e.g. age 45, retire 60, £200k pot: ~£134k unpaid over 10 years).
- **Engine.** The pension is now the last tier: once savings are empty,
  more is drawn from any open pension, split by balance, grossed up for
  Income Tax. Anything left is recorded as `unfundedSpending`; extra draws
  as `extraPensionWithdrawal` (both only when used). `rowRunsOut()` adds
  "over £1,000 unpaid" to the £1,000 balance test, and is shared by the
  headline, `planSucceeds`, `planSummary`, the supportable-age search and
  Monte Carlo.
- **Effects.** The example above now succeeds for real (its pension pays,
  money lasts to 2066). Plans relying on a pension they can't take yet now
  run out in the first unpaid year. Baseline fixture: only ages 94–100
  (at or after the plan end) change. Supportable-age tests re-tuned: a
  pension-only plan can't retire before 57.
- **App.** The run-out warning says when money is locked in a pension or
  LISA; the bridge table has an Unpaid column. v29.

## 2026-12-08 — Minimum pension age (064)

- Implements `intent/064-minimum-pension-age.md`, a calculation bug fix.
- **Why:** the engine opened the pension (lump sum and drawdown) at
  retirement, whatever the age, so a plan retiring at 50 drew its pension
  at 50. UK law sets a normal minimum pension age of 55, rising to 57 on
  6 April 2028 (Finance Act 2022) for anyone who doesn't turn 55 before then.
- **Engine.** `UK_REFERENCE.minimumPensionAge`, `pensionAccessAge()` (55 or
  57 from current age; turning 55 during 2028 gets 57) and
  `pensionStartAge()`. The lump sum and the 4%-rule withdrawal start at the
  later of retirement and that age, and the withdrawal is uprated from there.
  Before then the pot grows with no contributions and savings fund the gap.
  DB start ages are read as at least the access age.
  `householdAtRetirement` counts no pension income below the access age.
  Plans that retire at or after the access age are unchanged (baseline
  fixture unchanged).
- **App.** A new warning on Retirement Age, a line in the State Pension
  bridge, "Pension can be taken from age N" on the summary card, and the DB
  start age minimum follows the access age.
- Not modelled: protected pension ages, ill-health retirement, exact date
  of birth, any rise beyond 57 (§7 #19). MCP engine and `llms-full.txt`
  updated. v28.

## 2026-10-06 — Account data controls (063)

- Implements `intent/063-account-data-controls.md`: the database half of
  intent 060 (privacy findings F3, F4, F8), which the earlier session's
  permission policy had blocked.
- **Invite-only sign-up in the database.** A `before insert` trigger on
  `auth.users` refuses addresses not on `private.beta_invites`; being
  invited grants `advanced_access`. Existing accounts are carried over.
- **Consent only after confirmation, with evidence.** A ticked box is
  pending until the address is confirmed. The consent time comes from the
  server clock; the wording version is stored; every change is logged in
  `private.consent_events`.
- **Unsubscribe and do-not-email list.** Per-profile `unsubscribe_token`,
  an `unsubscribe` Edge Function (also one-click, RFC 8058), a new
  `unsubscribe.html` page, `private.marketing_suppressions` and a
  `private.marketing_list` view as the only export.
- **Delete my account** in the account panel, via a `delete-account` Edge
  Function. Deleting an opted-in account keeps the address on the
  do-not-email list.
- **Clean-up.** A daily pg_cron job deletes sign-ups never confirmed after
  7 days; `private.inactive_accounts` lists accounts with no sign-in for
  24 months.
- Functions are in `tools/accounts/functions/`; the schema stays one
  re-runnable `tools/accounts/schema.sql`.
- `sw.js` cache and `APP_VERSION` to v27; `unsubscribe.html` precached.

## 2026-10-06 — Branded sign-in email (062)

- Implements `intent/062-branded-sign-in-email.md`. The Advanced sign-in
  email looked like it came from Supabase (default wording, a link to the
  `…supabase.co` project address).
- Branded HTML templates for Supabase's *Confirm signup* and *Magic Link*
  emails in `tools/accounts/email-templates/`, for the owner to paste in
  (setup step 5).
- Their link points at the app (`?token_hash=…&type=email`); the app posts
  it to `/auth/v1/verify`. The PKCE `?code=` and hash returns still work,
  so links from the default templates keep signing in.
- The sender stays Supabase's until custom SMTP is set up (step 6).
- `sw.js` cache and `APP_VERSION` to v26.

## 2026-10-04 — Privacy and UX review follow-ups (059–061)

Built without a grilling round at the owner's request ("don't stop to ask
me"); `intent/059-review-batch.md` explains, and each child intent records
the decisions made in its place.

### Privacy and compliance (060)

- Implements `intent/060-privacy-compliance.md`, the Notion "Privacy &
  Compliance Review (Oct 2026)", findings F1–F10.
- **F1** Public wording corrected everywhere it said "no account" or
  "nothing is uploaded": static summary, Open Graph, FAQ JSON-LD, Data menu,
  footer, README, `llms.txt`, `llms-full.txt`, docs. Plan figures still never
  leave the device; the wording now also covers the Advanced account and
  feedback.
- **F2** New `privacy.html` notice (controller, lawful bases, processors,
  transfers, retention, rights, ICO, every local-storage key, children),
  linked from the footer, Data menu, account panels and feedback page.
- **F3/F9** `docs/privacy/`: data-request runbook (with retention clean-up
  SQL), breach plan, records of processing with DPIA screening. Triage now
  redacts closed feedback after 12 months and never touches
  `privacy-request` issues.
- **F5** Fonts self-hosted (`fonts/`, SIL OFL, precached); no page contacts
  Google.
- **F6** Feedback form discloses Cloudflare, GitHub and AI triage, warns
  against names and balances, and gains a "Privacy or data request" type
  (email required, labelled `privacy-request`).
- **F10** CSP `<meta>` on every page (tested against the config hosts);
  PKCE magic links; keyed (HMAC) IP hash in the feedback Worker; sign-out
  note; invite-only sign-in message; MCP README says "keeps no plan data".
- **Not done (blocked):** the Supabase changes for F3/F4/F8 (invite-only
  gate in the database, consent applied only after email confirmation,
  server-set consent time and wording log, delete-my-account and
  unsubscribe functions, scheduled clean-up of unconfirmed sign-ups). The
  session's permission policy refused the schema change, so none of it was
  written or applied; the notice and runbook describe the manual process
  until it is. Owner actions are listed in the PR.

### UX review follow-ups (061)

- Implements `intent/061-ux-review-followups.md`, the open items of the
  Notion "UI/UX Form & Data-Entry Review (Sept 2026)".
- Clamp and blank-entry hints in a polite live region (`describeClamp()`,
  unit-tested).
- Structured warnings: inline amber notes under the field
  (`aria-describedby`), a "N things to check" banner (`role="status"`) whose
  lines focus the field.
- Collapsible input sections with summaries (remembered per device); jump
  nav (buttons, phone drop-down, and a compact copy in the sticky bar);
  changed-from-default markers.
- Pending results fade with `aria-busy`; verdict announced after a pause.
- Reset without reload, with 10-second Undo and backup download;
  `navigator.storage.persist()`; multi-tab notice; last-exported note;
  first-visit quick start.
- Tailwind CSS regenerated. Cache and `APP_VERSION` v25 with a
  `USER_CHANGELOG` entry. Docs §1, §2.2, §3.1, §3.5–3.7, §3.12, §3.16,
  new §3.20, §5.1, §5.2, §5.4 and §7 updated.

## 2026-10-03 — Friends-and-family beta starts (058)

- Implements `intent/058-start-beta.md` (moved to `intent/done/`), roadmap
  #23.
- `advancedRequiresAccount: true` in `account-config.js`: Advanced now needs
  a signed-in account with `profiles.advanced_access`. No code change; the
  gate and sign-in dialog come from intents 044 and 045.
- Open-beta users keep their Advanced settings saved; Simple mode ignores
  them and says how many are switched off.
- Cache and `APP_VERSION` v24, with a `USER_CHANGELOG` entry. Docs §3.15 and
  §5.2, and `tools/accounts/README.md` updated.
## 2026-10-03 — Accounts go live (057)

- Implements `intent/057-accounts-go-live.md`. `account-config.js` now
  points at the owner's Supabase project (London) with its **publishable**
  key, so "Sign in (for Advanced mode)" appears in the ⚙ Data menu.
  `advancedRequiresAccount` stays `false`: Advanced is still an open beta.
- The schema was applied to the project from an agent session. Its
  advisors raised three issues, now fixed both in the project and in
  `tools/accounts/schema.sql` so a rebuild matches what is live:
  - `touch_profile` gets a fixed `search_path`.
  - `EXECUTE` on the `handle_new_user` trigger function is revoked from the
    API roles.
  - The RLS policies wrap `auth.uid()` in a `select`, so it is evaluated
    once per query.
- `tools/accounts/README.md` gains the setup details found along the way:
  "Allow new users to sign up" must be on; the redirect URLs need the
  `**` wildcard; first-time users get the "Confirm signup" email template;
  and which key to copy. Docs: `docs/TOOL_DOCUMENTATION.md` §3.16, §5.2,
  §5.4 and §6.2.
- Cache and `APP_VERSION` v23, with a `USER_CHANGELOG` entry.

## 2026-10-02 — Roadmap batch, built autonomously (034–056)

One release (cache and `APP_VERSION` v22, one `USER_CHANGELOG` entry)
covering most of the Notion roadmap. The owner asked for every buildable item
with no confirmation round, so there was no grilling; each intent records the
decisions taken and why. The umbrella is `intent/034-roadmap-batch.md`; all
intents are moved to `intent/done/`. Docs: `docs/TOOL_DOCUMENTATION.md` §1,
§2.2, §3.2–§3.5, new §3.13–§3.19, §4.3–§4.5, §4.7, new §4.8–§4.11, §5.1,
§5.2, §5.4, §5.5, §6.2 and §7 (items 2, 3, 4, 6, 8, 11 rewritten; 13–16
added). The individual-mode regression baseline is **unchanged**: every new
engine input is opt-in.

### Chart hover tooltips restored (035)

- Implements `intent/035-chart-hover-tooltips.md`. Bug found while building:
  release #31 (v20) replaced Recharts' `Tooltip` with the new `InfoTooltip`
  in both charts, so hovering showed nothing. Recharts' tooltip is now
  imported as `ChartHoverTooltip`.

### Tailwind CSS regeneration tool (036)

- Implements `intent/036-tailwind-regeneration.md`. Dev-only
  `tools/tailwind/` (pinned Tailwind 3.4.19) rebuilds the inlined CSS from
  the app script, safelisting every original class so the output is a
  superset. Classes already in use but missing CSS (focus-visible rings,
  `grid-cols-4`, several hover colours) now work. Repo-only.

### Living Standard in today's money (037)

- Implements `intent/037-living-standard-todays-money.md`, roadmap #5.
- Why: the bands are today's money but were compared with future-£ income,
  flattering distant retirements by about (1 + inflation)^years.
- Card, sticky banner, gauge and "below minimum" warning now compare the
  today's-money income; the gauge leads with it.
- Addendum fixes found on the way: household State Pension and DB pension
  are now the projection's nominal figures for that year (they were
  today's-money inputs added to a future-£ figure), and sustainable income
  applies the withdrawal rate to ISAs and other savings too (tax-free).
  Example: the default plan's first-year income went from £33,370 (shown as
  "Moderate" against today's-money bands) to £64,730 in 2056 pounds,
  ≈ £26,700 in today's money ("Minimum"). The projection engine is unchanged.
- New `householdAtRetirement()` and `planSummary()` in the engine span,
  shared by every feature below.

### Mortgage interest (038)

- Implements `intent/038-mortgage-interest.md`, roadmap #9. Mortgage Interest
  Rate input (default 4.5%); the balance shown is the present value of the
  remaining payments. Payments and payoff year unchanged; the engine treats a
  missing rate as 0%, so old callers and the baseline are unchanged.

### A still-working partner's take-home pay (039)

- Implements `intent/039-working-partner-pay.md`, roadmap #8. Per-person
  `takeHomePay` in couple mode, counted only while that person works after
  the other has retired, inflation-uprated, ahead of drawdown and savings,
  not taxed. Earnings bar in the income chart. Limitation #2 narrowed.

### "What if?" sliders (040) and "What matters most" (041)

- Implement `intent/040-what-if-sliders.md` (roadmap #7) and
  `intent/041-what-matters-most.md` (roadmap #6). Collapsible cards computed
  only while open. `applyWhatIf()` and `sensitivityAnalysis()` in the engine
  span. Wording is mechanical only ("These are not recommendations"), per
  the owner's constraint on #6.

### Share with your AI assistant (042)

- Implements `intent/042-share-with-ai.md`, roadmap #36. Data menu view that
  builds anonymised Markdown (headline results, inputs, methodology, example
  questions, plan JSON) to copy or download; Advanced adds the yearly table
  and scenarios. Nothing is sent by the app.

### AI and search discoverability (043)

- Implements `intent/043-ai-discoverability.md`, roadmap #29. Meta
  description, Open Graph, JSON-LD, a static crawlable summary in `#root`,
  `llms.txt`, `llms-full.txt`, `robots.txt`, `sitemap.xml`. No tracking.

### Simple and Advanced modes (044) and accounts (045)

- Implement `intent/044-simple-advanced-modes.md` (roadmap #12) and
  `intent/045-accounts.md` (roadmaps #13, #14).
- Header switch; Advanced-only inputs are saved but stripped by
  `planForMode()` in Simple mode, which notes how many are switched off.
- Supabase magic-link accounts over REST (no SDK), off until
  `account-config.js` is filled in. Unticked marketing-consent box at
  sign-up. `profiles` schema with row-level security in `tools/accounts/`.
  Plan figures are never sent. Advanced is an open beta preview until
  `advancedRequiresAccount` is turned on for the friends-and-family beta.

### Advanced features (046–053)

- Implement `intent/046-scenarios.md` (#15), `047-allocation-comparison`
  (#16), `048-state-pension-bridge` (#17), `049-phased-spending` (#18),
  `050-report-export` (#19), `051-monte-carlo` (#20),
  `052-property-downsizing` (#21) and `053-multiple-db-pensions` (#31, #32).
- Engine: optional `spendingPhases`, `oneOffCosts`, `property`,
  `returnShocks`, `dbPensions` and per-scheme indexation, plus
  `runMonteCarlo()` (seeded, 1,000 runs, 12%/1% illustrative volatility).
  `UK_REFERENCE.rpi` added for RPI-linked schemes (inflation + 1 point until
  the 2030 CPIH alignment).
- UI: scenarios with compare table and chart; pension vs ISA vs cash table;
  bridge table; Monte Carlo fan chart; printable report through a portal and
  print CSS.

### Savings-account cap in Simple mode (054)

- Implements `intent/054-savings-account-cap.md`, roadmap #22. Simple mode
  allows 3 other-savings accounts per person; existing extras are kept and
  counted.

### MCP server (055)

- Implements `intent/055-mcp-server.md`, roadmap #30. Stateless Streamable
  HTTP Worker in `tools/mcp/worker/` with five read-only tools, running the
  app's own engine via the generated `engine.generated.js`. New
  `tests/test-mcp-worker.mjs` (in CI) and `deploy-mcp-worker.yml`.

### Brand identity (056)

- Implements `intent/056-brand-identity.md`, roadmap #33. Ink palette in
  place of Tailwind's stock blue (via the Tailwind config), sunrise mark for
  the icon and header, plain Fraunces wordmark, warm paper background,
  softer cards; manifest, theme colour and `feedback.html` follow.

### Daily feedback triage routine (roadmap #35)

- Not code. The private feedback repo was attached to a session this time.
  The routine fires daily at 06:52 UK time into a dedicated Haiku 4.5
  session that has the feedback repo attached (a fresh session per run had
  no GitHub access), following `tools/feedback/TRIAGE.md`. Its first run
  triaged the three waiting issues. `tools/feedback/README.md` step 7
  updated.

### Tests

- `tests/test-engine.js`: 20 new checks (74 total). `tests/test-mcp-worker.mjs`:
  10 checks. Headless Playwright checks at desktop and phone widths, light
  and dark, listed in docs §5.4.

## 2026-09-30 — ISA and LISA hard caps (033)

- Implements `intent/033-isa-lisa-hard-cap.md` (moved to `intent/done/`),
  roadmap #4.
- Input: each ISA contribution box is limited to what is left of the £20,000
  combined allowance after the other two; the LISA box also to £4,000/yr.
  Other boxes are never rewritten. Subtitle shows the remaining amount.
- Engine: new `isaContributionsFor()` caps contributions (LISA first, excess
  off S&S ISA then Cash ISA) and applies the LISA age-50 contribution stop;
  `projectJoint()` and `computePotBreakdown()` both use it. Over-limit saved
  plans load unchanged and are capped in the projection.
- Calculation change: plans over the limits, or with LISA contributions past
  50, now project lower ISA balances. The default/individual baseline is
  unchanged.
- Warnings reworded to say what is not counted; new warning when LISA
  contributions stop at 50 before retirement.
- Docs: §3.5, §4.1, §4.7, §5.4, §7 item 7. Cache and `APP_VERSION` v21 with
  a `USER_CHANGELOG` entry. Tests added to `tests/test-engine.js`.

## 2026-09-29 — Input accessibility, number formatting and reliable saving (030, 031, 032)

- Implements `intent/030-slider-accessible-names.md`,
  `intent/031-thousands-separators.md` and
  `intent/032-autosave-flush-and-failure.md` (all moved to `intent/done/`),
  shipped as one release from the UI/UX review of 2026-09-29.
- 030: `SliderWithInput` names its slider and number box explicitly
  (`label`/`htmlFor`, `aria-labelledby`), gives the slider an
  `aria-valuetext` with prefix, value and suffix, and links the subtitle with
  `aria-describedby`. The three hover-only tooltips now use one shared,
  memoised `InfoTooltip`: a focusable button that opens on tap, Enter or
  Space, closes on Esc, blur or a tap elsewhere, and is linked with
  `aria-describedby`.
- 031: number boxes show thousands separators when not focused and raw
  digits while editing, via pure `formatNumber` / `parseNumberInput`
  (unit-tested). Pasted `£1,200` or `6%` parse correctly. The box grows with
  its content instead of the fixed `w-20`. A blank or non-numeric entry now
  restores the previous value rather than resetting to the field's minimum.
- 032: autosave flushes on `pagehide` and when the tab is hidden, so a close
  inside the 600ms debounce no longer loses the last edit. `saveState`
  reports success; on failure the header shows a persistent "Not saved on
  this device — export a backup" button (which runs Export) and "Saved" no
  longer appears. The "Saved" timer now has its own effect with working
  cleanup. Reset clears the pending snapshot so the flush can't re-save over
  it.
- Deviations from the intents: separators are grouped by a small regex
  rather than `Intl.NumberFormat('en-GB')` (identical output, and the test
  sandbox has no `Intl`); the failure notice runs Export directly instead of
  linking to the Data menu.
- Cache and `APP_VERSION` bumped to v20, with a `USER_CHANGELOG` entry. No
  engine or calculation change; the regression baseline is untouched.

## 2026-09-28 — Larger life expectancy scale (029)

- Implements `intent/029-larger-life-expectancy-scale.md` (moved to
  `intent/done/`). The Life Expectancy slider now runs 75–110 (was 85–100).
  Its minimum is `max(75, retirement age + 1)`, and raising retirement age
  lifts life expectancy to stay above it.
- The default for new and reset plans is 81, the rounded mean of ONS UK
  period life expectancy at birth 2022 to 2024 (79.1 male, 83.0 female), held
  in `UK_REFERENCE.lifeExpectancy` with its source. It replaces the
  hard-coded 95. Saved plans keep their stored value.
- One engine change: `projectJoint()` ran to a fixed age 100, which would
  have cut a plan with life expectancy above 100 short. It now runs to
  `max(100, life expectancy)` per person; results for life expectancy of
  100 or less are identical (the individual-mode baseline is unchanged).
- Cache and `APP_VERSION` bumped to v19, with a
  `USER_CHANGELOG` entry.

## 2026-09-27 — Grilling uses structured questions (028)

- `.claude/skills/grilling/SKILL.md` now asks each frontier question with
  the `AskUserQuestion` tool instead of printing a round as one markdown
  block. Each question restates its context in 1-2 sentences (the person
  answering may not have originated the idea being grilled), asks exactly
  one decision, and offers 2-4 options with the recommendation as option
  1. A round with more than 4 questions splits across multiple
  back-to-back calls; a short plain-text recap runs between rounds.
- Process-only: no product/calculation change, no `USER_CHANGELOG` entry.

## 2026-09-24 — Service worker precaches fresh files (027)

- Fixes `intent/027-sw-stale-precache.md` (moved to `intent/done/`). The
  install step now fetches each precached asset with `cache: 'reload'`.
  Before, `cache.addAll` could be answered from the browser's HTTP cache
  (GitHub Pages sends `max-age=600`). v17 was installed on a desktop
  browser with the v16 `feedback-config.js`, so the page ran v17 with no
  feedback endpoint and hid the "Send feedback" links.
- Cache and `APP_VERSION` bumped to v18. Its install fetches fresh, which
  repairs browsers already stuck like that. A "What's new" entry is added.

## 2026-09-24 — Feedback links go live (026)

- `feedback-config.js` now points at the deployed Worker,
  `https://retirement-planner-feedback.aggallim.workers.dev`, so the "Send
  feedback" item in the ⚙ Data panel and the footer link appear. Cache
  and `APP_VERSION` bumped to v17, with the "What's new" entry.
- The deploy workflow's KV step now stops with a clear error when
  Cloudflare rejects the token. Before, it carried on and failed later
  with a confusing wrangler config error.
- `tools/feedback/README.md` adds the one-time `workers.dev` subdomain step
  that the first deploy needed.
- Completes `intent/026-user-feedback.md` (moved to `intent/done/`).

## 2026-09-24 — User feedback pipeline (026)

- New "Send feedback" item in the ⚙ Data panel, with the line "Sends only
  what you type here to the developer. Your plan figures aren't included."
  There's also a plain "Send feedback" footer link. Both open the new
  `feedback.html` page in the same tab and pass the app version in the URL
  hash. The page asks for:
  - a type
  - a description
  - optional steps or figures
  - an optional email "if you'd like to hear when this is fixed"
- On success, the page shows a thanks message. On any failure, it shows a
  "didn't send" message and keeps the user's text. Both links are hidden
  while `window.FEEDBACK_ENDPOINT` in the new `feedback-config.js` is
  empty. The Data panel's privacy note now mentions sending feedback.
- `feedback.html` posts to a Cloudflare Worker (`tools/feedback/worker/`).
  The Worker:
  - accepts only `ALLOWED_ORIGINS`
  - drops submissions that fill a hidden decoy field
  - validates lengths
  - limits to 5 an hour per IP and 20 a day in total (counters in KV,
    IPs hashed)
  - files a `needs-triage` issue in the private
    `aggallim/retirement-planner-feedback` repo, including the optional
    email
- `.github/workflows/deploy-feedback-worker.yml` deploys the Worker on
  changes to `main`, using three repo secrets the owner set by hand (this
  environment's proxy blocks Claude from setting Actions secrets or
  reaching Cloudflare). `tests/test-feedback-worker.mjs` (12
  dependency-free checks) runs in CI alongside the engine tests.
- `tools/feedback/TRIAGE.md` sets the rules for the daily Claude Code
  triage routine (Haiku 4.5): type and priority labels, duplicates, spam,
  a triage comment saying whether the submitter wants updates, swapping
  `needs-triage` for `triaged`, and one push digest (nothing when there's
  nothing new). The routine never copies an email address anywhere and
  never builds anything.
- Why a Worker and not a token in the page: the site is public, so any
  token in it is public too. Why a private repo: users may type real
  figures, and emails. The first design, a Google Form with Apps Script,
  was replaced before merge because the owner didn't want to maintain a
  form by hand. An email relay read through Gmail was rejected because it
  would expose the owner's mailbox to text written by strangers.
- Ships with `FEEDBACK_ENDPOINT` empty, so the links stay hidden. Merging
  runs the first Worker deploy; a follow-up PR sets the Worker URL, which
  turns the links on and adds the "What's new" entry.
- New `APP_VERSION` constant. `tests/test-engine.js` now fails if it
  differs from the `sw.js` cache version.
- No engine changes.

## 2026-09-23 — Defined Benefit (DB) pension support (025)

- Each person can now enter one DB pension (scheme name, annual amount in
  today's money, start age) in its own "Defined Benefit (DB) Pension"
  input section. Absent fields — every plan saved before this change —
  read as "no DB pension" via `dbPensionOf()`; no migration function.
- Engine (`projectJoint()`): DB income is modelled exactly like State
  Pension — paid from its own start age, uprated from today by the single
  household inflation rate, and added to that person's own taxable income
  (sharing their Personal Allowance and bands with State Pension and
  drawdown). State Pension + DB form one pooled "guaranteed income" that
  funds target expenses before the savings tiers; the 4%-rule drawdown is
  unchanged. Why the household inflation rate rather than a per-scheme
  indexation input: that's the free-tier simplification the intent chose
  (per-scheme indexation is paid-tier roadmap #32), disclosed in both the
  amount field's tooltip and "How we calculate this".
- New row fields `dbPension`, `p1DbPension`, `p2DbPension`; `netIncome`
  now includes DB. The Living Standard household figure includes DB (and
  its tax), with a "DB £X" entry in its sub-line.
- Display: a separate "DB Pension" series in the Retirement Income vs
  Expenses chart (shown only when someone has one), a conditional seventh
  "DB pension" line in the assumptions panel, and a new warning for a gap
  between retirement and DB start age (`dbPensionGapYears()`).
- Not modelled (documented in §7): DB commutation/tax-free lump sum,
  Annual Allowance/Lump Sum Allowance interaction, survivor's pension,
  multiple DB pensions per person (roadmap #31).
- Regression: the individual-mode baseline fixture is **not** regenerated.
  The baseline check now asserts the three new DB row keys are zero in
  every row, then compares every other field against the unchanged
  pre-025 fixture — so default output is identical to before. Five new
  `tests/test-engine.js` cases cover DB tax, start age/uprating, pooled
  funding, absent-field defaults and the gap warning.
- Implements `intent/done/025-db-pension-support.md`.

## 2026-09-23 — Simplify the requirement lifecycle: no post-intent approval gate, spec removed (024)

- Grilling already ends with the user confirming a shared understanding
  before the intent file is written; that confirmation is now the
  lifecycle's only approval checkpoint — nothing after the intent is
  committed pauses for a further nod. `spec/NNN-slug.md` is removed from
  the lifecycle entirely (not merely optional) for every future
  requirement, including calculation-engine changes; correctness there
  still comes from the §5.4 verification checklist and
  `tests/test-engine.js`, not from a spec document. `plan.md` becomes a
  judgment call rather than mandatory. A question that comes up
  mid-implementation now goes straight to the user instead of being
  routed through a spec; if the answer materially changes scope or
  behaviour, it's appended to `intent/NNN-slug.md` as a dated addendum.
  `spec/` and its existing `done/` entries are untouched as historical
  record.
- `CLAUDE.md` and `CONTRIBUTING.md` (including the lifecycle diagram)
  updated to match; the `conventional-branch` skill's repo notes no
  longer mention a spec file.
- Process only — no user-facing change, no `USER_CHANGELOG` entry, no
  `sw.js` cache bump.
- Implements `intent/done/024-simplify-sdlc-skip-spec.md`.

## 2026-09-23 — Fix mobile horizontal overscroll revealing blank whitespace (023)

- Swiping left on a phone (installed as a PWA or in the browser) could
  scroll the whole page sideways and show a strip of unstyled blank white
  space. Root cause: three `tooltip-content` panels (the `SliderWithInput`
  info tooltip and two others) are `w-56` (224px) boxes hidden via
  `visibility: hidden` rather than `display: none`, so their layout box
  still counted towards the page's scrollable width wherever a trigger
  icon sat close to a narrow viewport's right edge — and nothing on the
  page stopped that extra width from being horizontally scrollable at all.
  Fixed with a page-level `overflow-x: clip` on `html`/`body` (plus
  `overscroll-behavior-x: none` alongside the existing
  `overscroll-behavior-y: contain`) — a defensive clamp that forecloses
  this whole class of bug for any element, not just the three current
  tooltips, chosen over `overflow-x: hidden` because `hidden` was found
  (by testing) to break the mobile sticky summary bar's `position:
  sticky` (003), where `clip` does not.
- `USER_CHANGELOG` entry added (`v14`), `sw.js` `CACHE` bumped `v13` →
  `v14`.
- Implements `intent/done/023-mobile-horizontal-overscroll.md`.

## 2026-09-23 — Auto-subscribe to activity on PRs an agent session opens (022)

- `CLAUDE.md` step 7 and `CONTRIBUTING.md` step 3 now say to subscribe to
  a PR's activity immediately once it's opened, without waiting to be
  asked — the repo owner's standing preference, recorded so future agent
  sessions in this repo don't need to ask each time. Only affects PRs an
  agent session itself opens here; doesn't change anything about PRs a
  human contributor opens.
- Process only — no user-facing change, no `USER_CHANGELOG` entry.
- Implements `intent/done/022-auto-watch-own-prs.md`.

## 2026-09-23 — Relicense from GPLv3 to all-rights-reserved (021)

- Replaced the GPLv3 `LICENSE` text with an explicit "all rights
  reserved" notice (copyright held by the repository owner, `aggallim`)
  — the repo stays public (for GitHub Pages hosting) but the source is
  no longer open source. No external contributors or forks existed to
  consider (sole copyright holder throughout the repo's history).
  `README.md` gains a matching `## License` section stating the same.
  Process/repo change only — no code, calculation, or app-behaviour
  change, so no `USER_CHANGELOG` entry and no `sw.js` cache bump.
- Implements `intent/done/021-relicense-all-rights-reserved.md`.

## 2026-09-22 — Intent files are committed on the requirement branch (020)

- Lifecycle step 1 in `CLAUDE.md` and `CONTRIBUTING.md` said to commit the
  intent "straight to `main`". Branch protection (007) forbids that, and
  every intent since has actually landed through its requirement's PR. The
  docs now say so: grill, create the branch, commit the intent as its first
  commit, never to `main`.
- The draft PR now opens right after the intent commit instead of waiting
  for the spec. The only reason to wait was that a fresh branch had no diff
  against `main`; the intent commit gives it one.
- `CONTRIBUTING.md` step order is now 1 Intent, 2 Branch, 3 Open the draft
  PR, 4 Spec, with the cross-references, diagram and "Opening the PR"
  section updated to match. `CLAUDE.md` keeps its step numbers.
- 019's "Agent sessions with a harness-assigned branch" section now lists
  the intent among the steps done on the `<type>/NNN-slug` branch.
- Process only — no user-facing change, no `USER_CHANGELOG` entry.
- Implements `intent/done/020-intent-on-branch.md`.

## 2026-09-22 — Agent sessions use `<type>/NNN-slug` branch names (019)

- Agent sessions no longer do requirement work on their harness-assigned
  branch (e.g. `claude/pensive-newton-rymumn`). They now create
  `<type>/NNN-slug` off `main` like any contributor. Before this, the docs
  exempted those names because they pass the grammar via the `claude/`
  prefix. But the names are random, so they broke the repo's
  `<type>/NNN-slug` traceability and the skill's description guidelines.
- **Why now:** the exemption assumed a remote session could only push to
  its assigned branch. A test push of a new branch (this one) succeeded.
- `CLAUDE.md` step 3, `CONTRIBUTING.md` ("Agent sessions with a
  harness-assigned branch") and the `conventional-branch` skill's "Use in
  this repo" section record this as standing permission. They also give a
  fallback to the assigned branch if a push is ever rejected.
- Process only — no user-facing change, no `USER_CHANGELOG` entry.
- Implements `intent/done/019-conventional-branch-names.md`.

## 2026-09-22 — UK income tax in retirement, Lump Sum Allowance, reference figures, methodology (018)

Implements `intent/018-uk-income-tax.md` / `spec/018-uk-income-tax.md`,
covering Notion roadmap #3, #12, #26 and #19 as one requirement (intent
decision 22: the four items depend on each other), with `sw.js` going
`v12` → `v13`.

**Why:** this closes the tool's headline caveat, known limitation #1
("Income tax in retirement is not modelled"). Spending and the Retirement
Living Standards are after-tax figures, but State Pension and pension
drawdown were counted at full gross value.

**What:**

- **`UK_REFERENCE`** — one tax-year-tagged object (`taxYear: '2026/27'`,
  `lastUpdated: '6 April 2026'`) inside the first `ENGINE-EXTRACT` span,
  holding every UK reference figure with its source URL: income tax bands,
  allowance, taper and freeze year; State Pension; Lump Sum Allowance;
  pension annual allowance; MPAA; ISA/LISA limits and bonus; the Retirement
  Living Standards; and the not-modelled references. `PLSA` is now an alias
  of `UK_REFERENCE.plsa`. Rewired to read from it: `makePerson`'s State
  Pension default; the ISA/LISA/annual-allowance/State Pension tooltips and
  subtitles; `projectJoint()`'s pension cap, LISA bonus and LISA access age;
  `computePotBreakdown()`'s cap and bonus; the three allowance warnings; the
  lump-sum checkbox label; the methodology section; and the footer. The
  rewire was checked to be behaviour-neutral (unchanged baseline, identical
  rendered text) before any calculation changed.
- **Income tax in `projectJoint()`** — new `taxThresholdsFor()` (frozen
  through row year 2030 = tax year 2030/31, then uprated by the inflation
  input) and `incomeTaxFor()` (rest-of-UK bands with the £100k taper). Each
  person's pension draw + State Pension is taxed against their own
  allowance. Tax reduces net income and the larger gap is funded from the
  existing tax-free savings tiers in the existing order — no gross-up; the
  4%-rule draw stays gross. ISA/LISA/other-savings draws and the lump sum
  are untaxed.
- **Lump Sum Allowance** — tax-free cash = min(25%, £268,275) per person;
  the excess stays in the pension and is taxed as income when drawn.
- **New row fields** — `p1/p2StatePension`, `p1/p2TaxableIncome`,
  `p1/p2Tax`, `p1/p2LumpSum`, `p1/p2LumpSumExcess`, household `incomeTax`
  and `netIncome`. `deflate()` moved into the engine span beside the new
  `lifetimeTaxTotals()` and `computeTaxNotes()` so all three are tested.
- **UI** — income figures (Income card, sticky bar, gauge, Living Standard)
  are after tax, with a "Pension · State · Tax" sub-line; the Retirement
  Income chart gains a negative grey "Income Tax" bar and a "Total after
  tax (today's money)" tooltip row; a lifetime-tax line with its
  today's-money equivalent and a "2026/27 tax year" label; a neutral,
  fact-only "Tax notes" panel (five note types, each linked to GOV.UK); the
  Safe Withdrawal Rate tooltip notes the rate applies before tax; the
  `VerdictHero` caveat mentions estimated Income Tax instead of "no tax";
  and "Assumptions & Disclaimers" becomes "How we calculate this" with a
  "Figures last updated" line, new tax blocks and a source link beside each
  figure.
- **Retirement Living Standards refreshed** (user decision Q2) from the
  PLSA 2025/26 figures to the 2026 Retirement Living Standards published by
  Pensions UK (formerly the PLSA): one-person £13,900 / £32,700 / £45,400,
  two-person £22,500 / £45,400 / £62,700 (after tax, excluding housing
  costs, outside London). The UI names Pensions UK wherever it names the
  source. The gauge range still contains every band.
- **Annual allowance / MPAA** — explained in the docs only (§4.3); the £60k
  cap was already in the engine and the MPAA can't trigger here.
- `docs/TOOL_DOCUMENTATION.md` (header, §1, §3.4, §3.5, new §3.10, §4.2,
  §4.3, §4.7 with a Source column, §5.2–§5.4, §7 #1 replaced in place) and
  `CLAUDE.md`'s scope line updated in the same PR.

**Individual-mode baseline regenerated deliberately.** Tax is always on
(intent decision 11) and the Lump Sum Allowance binds on the default plan,
so `tests/fixtures/individual-baseline.json` was regenerated. Before
regenerating, the only failing check was the byte-for-byte baseline; every
other original check passed unchanged. Confirmed before → after (default
plan):

- every row gains the 12 new fields; existing fields differ only from 2056
  (the retirement year) onward;
- the lump sum is capped: 25% would be £285,410, so the lump is £268,275
  and £17,135 stays in the pension;
- 2056: pension draw £34,249 → £34,935, ISA draw £55,560 → £56,439, tax
  £1,565;
- 2058 (State Pension starts): tax £8,123, ISA draw £26,631 → £34,027;
- 2091 (final row): `totalIsa` £525,244 → £0 (ISAs empty from 2086),
  `totalPension` £684,991 → £698,699;
- no depletion before or after — the verdict stays "On track";
- lifetime tax 2056–2086: £370,489 (≈ £92,800 in today's money).

Tests: 21 → 32 (band boundaries, taper, freeze-then-uprate, per-person
allowances, LSA cap, untaxed savings, wider savings draw, withdrawal rate,
State Pension and the freeze, `lifetimeTaxTotals`, `computeTaxNotes`).

**Resolutions** (spec/018): R1 row year Y = tax year Y/Y+1, frozen through
2030; R2 lump-sum label shows "(up to £268,275)"; R3 all four thresholds
freeze and uprate together; R4 no rounding inside the calculation; R5 the
LSA is never uprated; R6 lifetime window is first retirement → plan end,
today's money = Σ each year's deflated tax; R7 strict ">" note boundaries,
first year only, rows to plan end, sorted by year/person/type; R8 `deflate`
moved into the engine span; R9 the household card's tax uses the same
helpers on its own components; R10 sticky bar "Income after tax"; R11
"Tax −£Z" only when tax > 0; R12 negative axis ticks "−£Xk"; R13 tax
netted into the Income chart tooltip total; R14 Tax notes hidden when
empty; R15 "See how we calculate this ↓".

## 2026-09-21 — Wave 1 bundle: today's-money, confidence language, "Explain this", plain language, privacy (013–017)

Five roadmap items (9, 20, 17, 18, 10) delivered as one shared spec, branch,
PR and build version (`sw.js` `v11` → `v12`), per the bundling decision
recorded in `intent/013-today-vs-nominal-money.md`'s Status section.
Implements `intent/013-today-vs-nominal-money.md`,
`intent/014-confidence-language.md`,
`intent/015-explain-this-breakdown.md`,
`intent/016-plain-language-pass.md` and
`intent/017-privacy-feature-messaging.md` /
`spec/013-wave-1-bundle.md`. `projectJoint()` itself is untouched
throughout — the one calculation-adjacent addition is the new, purely
additive `computePotBreakdown()` reconstruction, which reads
`projectJoint()`'s output rather than changing it.

- **013 — today's-money vs. nominal money.** New module-level
  `deflate()`/`formatToday()` display helpers (outside the engine-extract
  span; pure arithmetic on already-computed figures, at the household's
  single inflation rate). The Combined/Total Pot and Household/Annual
  Income summary cards, and the Living Standard detail card's big income
  figure, each gain a "≈ £X in today's money" line under the nominal
  figure. `ChartTooltip` (shared by `WealthChart` and `IncomeChart`) gains
  a "Total (today's money)" row after the per-series figures; `IncomeChart`
  excludes its `Target Expenses` reference series from that total (a
  spending target, not income), `WealthChart` nets in `Mortgage Debt`
  as-is. A permanent caveat line is added under the PLSA gauge, making
  existing known limitation #6 (PLSA bands aren't inflated forward)
  visible in the UI for the first time — not fixed; that's roadmap item
  #23. The sticky mobile bar and the per-person breakdown grid are
  deliberately unchanged (stay nominal-only).
- **014 — confidence/hedge language.** The Pot/Income card captions, the
  Living Standard detail card's caption, and both of `VerdictHero`'s
  insight lines now open with "Under these assumptions", reusing the
  phrase the existing headline sentence already established rather than
  inventing parallel wording. The status badge and the warning banner are
  deliberately untouched (stay plain/blunt).
- **015 — "Explain this" breakdown on the Pot figure.** New module-level
  `computePotBreakdown(people, projections, bothYear)`, added inside the
  existing `ENGINE-EXTRACT` span so `tests/test-engine.js` picks it up
  with no harness changes. Walks each person's known input balances/
  contribution rates (capped at the £60,000/year pension allowance, with
  the 25% LISA bonus, and each person's own contribution years stopping at
  their own `retirementAge` rather than the later `bothYear`) plus the
  per-year projection data to reconstruct Starting balance / Contributions
  / Growth (a residual) / Withdrawals, reconciling exactly against
  `household.totalPot`. A new "Explain this" click-to-expand button/panel
  on the Pot card (reusing the existing `ChevronUp`/`ChevronDown`
  collapse pattern) shows all four lines, always, including any that are
  £0. No breakdown added to Income, Living Standard, or the per-person
  grid.
- **016 — plain-language pass.** `VerdictHero`'s caveat sentence drops
  "sequence-of-returns risk" from the visible text; the term and its
  explanation move into an `Info`-icon hover tooltip, reusing
  `SliderWithInput`'s exact tooltip markup rather than inventing a new
  disclosure pattern. A review of 013/014/015's own new copy against the
  same plain-language standard needed no further changes beyond that
  rewording and 013's already-plain PLSA caveat wording.
  `docs/TOOL_DOCUMENTATION.md`'s own use of "sequence-of-returns risk"
  (developer documentation, a different audience) is untouched.
- **017 — privacy as a visible product feature.** New `Lock` icon, added
  to the existing hand-copied inline-SVG icon set. The footer gains a
  third line, and the ⚙ Data menu gains a fuller paragraph above
  Export/Import, both stating plainly that figures stay on this device —
  no account, no upload, no bank connection, no analytics — using the new
  icon. Neither claims zero network activity (Google Fonts loading is
  unaffected/unmentioned). No new prominent UI element added near the top
  of the input form (explicit non-goal).
- `tests/test-engine.js` gains `computePotBreakdown()` coverage: an
  individual-mode fixture and a new staggered-retirement couple fixture
  (withdrawals provably nonzero before `bothYear`), asserting the
  reconciliation identity, `totalPot` matching `household.totalPot`'s
  row-lookup rule, the pension-contribution cap, and that each person's
  contribution years stop at their own `retirementAge`.
- `docs/TOOL_DOCUMENTATION.md` §3.4 and §3.7 updated to describe all of the
  above; §4.7 and §7 are unchanged (013's PLSA caveat makes an existing
  limitation visible in the UI, it doesn't change what the limitation is).

## 2026-09-21 — Explorable assumptions panel (012)

- **New "Your projection assumes..." panel**, directly below the "Can I
  retire?" headline: a compact, module-level `AssumptionsPanel` component
  listing the six roadmap-named assumption categories in a fixed order —
  return (each person's pension growth rate, not the full 4-account ×
  2-person breakdown), inflation, retirement age, life expectancy,
  spending, and State Pension (amount and start age combined into one
  line). Couple-mode rows show a per-person pair where the underlying
  figure genuinely is per-person; inflation and spending stay single
  shared figures. The existing bottom "Assumptions & Disclaimers" section
  is untouched — the new panel links down to it for full detail rather
  than absorbing or duplicating its content.
- **Scroll-and-highlight click-through** — a new `scrollAndHighlight()`
  module-level helper (plain DOM `getElementById` + a restartable CSS
  animation class, no new state/ref plumbing) that every panel value is
  wired to, jumping to and briefly flashing the input card that sets it.
  Ten new DOM anchor ids were added (four per-person, doubled for `p1`/
  `p2`, plus two shared and one for the "Assumptions & Disclaimers" outer
  card) as small, additive wrapper `<div>`s — no restructuring of
  `PersonInputs` or the shared-assumptions cards.
- **`VerdictHero`'s existing caveat is repointed**, not reworded: "the
  Assumptions panel" changes from plain text to a button that scrolls to
  and highlights the new panel — the caveat's wording ("...see Known
  limitations in the Assumptions panel.") already made sense once that
  panel existed to point at.
- `VerdictHero`'s local `nameAt` helper is hoisted to a shared,
  module-level `nameAtAge()` (plus a new `nameValue()` for non-age
  per-person figures) so `AssumptionsPanel` can reuse the same couple-mode
  formatting convention without duplicating it — a behaviour-preserving
  refactor, not a copy change.
- **No calculation logic changed.** `AssumptionsPanel` only reads state
  `projectJoint()`/`verdict`/`longevity` already compute or that the
  sliders already hold; `node tests/test-engine.js` passes unchanged
  (18/18, no new cases needed).

## 2026-09-20 — "Can I retire?" headline verdict (011)

- **New headline at the top of results**, replacing the mid-page "Longevity
  Analysis" card rather than duplicating it: a direct on-track/needs-
  attention status badge (reusing the existing excellent/warning/critical
  severity split), a hedged supporting sentence naming a specific age
  ("Under these assumptions, your plan currently supports retiring at
  age 60" — deliberately not a flat yes/no, since the figure depends
  entirely on the plan's assumptions), a couple of lightweight rule-based
  insight lines, and an inline caveat pointing at the model's key
  simplifications. The existing summary cards (pot, income, PLSA band)
  move to directly beneath it as supporting detail.
- **New supportable-retirement-age search** — `findSupportableDelta()`, a
  bidirectional shared-delta search wrapping `projectJoint()` without
  modifying it (individual mode is just the `person2 === null` case of
  the same function). If the plan already succeeds, it looks for the
  earliest retirement age it could still support; if it fails, the
  smallest delay that fixes it. In couple mode the same delta is applied
  to both people rather than solved independently per person. The search
  is bounded by the existing per-person Retirement Age slider limits
  (`[max(50, currentAge+1), 75]`) — reusing a constraint the UI already
  enforces rather than inventing a new one — and reports "no supportable
  age found within typical limits" rather than a number when nothing in
  range changes the outcome.
- **Reuses, not redefines, the existing success test.** The verdict is
  driven by the same £1,000-combined-balance-from-first-retirement test
  the old Longevity Analysis card already used (now extracted into
  `planSucceeds()`), deliberately not a new margin/buffer definition.
- Resolved via two rounds of the `grilling` skill — the second
  specifically re-examining the two decisions where the chosen answer
  diverged from the initial recommendation (computing a supportable age
  for couples via a shared delta rather than skipping it, and hedging
  the verdict's supporting sentence while keeping its status badge
  direct).

## 2026-09-20 — Dismissable warning banner (008)

- **Whole-banner dismiss**, via a new **×** close control on the header's
  red warning banner. Closing it hides the entire banner, not individual
  warning lines.
- **Persists across reloads**, via a new `ukRetirementPlanner.dismissedWarnings.v1`
  localStorage key, deliberately separate from `STORE_KEY`/`PERSISTED_FIELDS`
  — same reasoning as the dark mode override key (010): "have I seen this"
  is device-local UI state, not plan data, so it never travels through
  Export/Import.
- **Keyed to the exact warning set shown at dismissal time**, via a
  `JSON.stringify` equality check against the live `warnings` array —
  order-sensitive is fine since `warnings` is built in a fixed order for a
  given input set. If any input change alters which warnings apply, the
  stored snapshot no longer matches and the banner reappears automatically.
- **↺ Reset clears the dismissal** too, alongside the rest of the saved
  plan.

## 2026-09-18 — Dark mode support (010)

- **System / Light / Dark toggle**, added to the existing ⚙ Data menu
  below Import. System (the default) follows `prefers-color-scheme` and
  switches live if the OS theme changes while the app is open; Light/Dark
  pin an explicit override. The override is stored under its own
  `ukRetirementPlanner.theme` localStorage key, deliberately separate
  from `PERSISTED_FIELDS`, so it never travels through Export/Import — a
  display preference isn't part of "the plan."
- **Whole app covered, including both charts.** `WealthChart`/
  `IncomeChart` take an explicit `isDark` prop to swap `CartesianGrid`/
  `XAxis`/`YAxis` stroke and `Legend` text colour; series/gradient
  colours, `ReferenceLine`s and `ChartTooltip` are deliberately
  unchanged between themes — already saturated/dark enough to read on
  both, and changing them would be an unasked-for colour-meaning
  decision.
- **No Tailwind CLI or build step introduced.** This repo's inlined
  stylesheet is precompiled and contains only the exact classes already
  in use, so `dark:`-variant classes would silently do nothing. Instead,
  every colour utility class the app actually uses gets a hand-written
  `.dark <class> { … }` override appended to the existing inline
  `<style>` block — the same pattern intents 003, 005 and 006 already
  used for Tailwind utilities missing from the compiled output, just
  applied more broadly. A Playwright pass across both themes (individual
  and couple mode, warning banner, both charts, the Data menu, and the
  Assumptions panel hovered and not) caught two real bugs before they
  shipped: the root background gradient's middle "via" stop is baked as
  a literal inside Tailwind's `--tw-gradient-stops` rather than exposed
  as its own overridable variable, and three light-background hover/
  focus states (`hover:bg-slate-50`, `hover:bg-slate-200`,
  `focus:bg-blue-50`, `focus:bg-teal-50`, `hover:bg-teal-50/30`) needed
  their own dark overrides too — both fixed and re-verified.
- Anti-flash inline `<script>` in `<head>`, ahead of the compiled
  stylesheet, applies the resolved theme synchronously before first
  paint (reads the same `localStorage` key and `matchMedia` query the
  React code does).
- `sw.js` cache bumped `v7` → `v8`; `USER_CHANGELOG` `v8` entry added
  (plainly user-facing — a new, visible feature).
- `docs/TOOL_DOCUMENTATION.md` §3.9 added, documenting the toggle and
  its System/Light/Dark behaviour.
- Renumbered from 006 to 008 to 010 while in progress, as
  `006-mobile-data-menu-overflow`, `007-dev-workflow-improvements`,
  `008-dismissable-warning-banner` and `009-tool-docs-history-cleanup`
  each claimed a number in turn — see `spec/done/010-dark-mode.md`'s
  Status section for the full history.
- Implements `intent/done/010-dark-mode.md`.

## 2026-09-17 — Trim roadmap and build history from tool docs (009)

- Removed the "Possible future additions" checklist from
  `docs/TOOL_DOCUMENTATION.md` §7 — it duplicated a roadmap already
  tracked on the project's Notion page (the declared source of truth for
  that doc), and the two copies had already started to drift apart.
- Removed `docs/TOOL_DOCUMENTATION.md` §8 Build history entirely — its
  per-requirement narrative duplicated what this file already records for
  every requirement. The two entries with no `CHANGELOG.md` equivalent
  (the pre-repo accuracy review and general design decisions) were folded
  into the "Initial release" entry below before §8 was deleted, so
  nothing not already duplicated elsewhere was lost.
- `CLAUDE.md`/`CONTRIBUTING.md` updated: the lifecycle no longer asks for
  a §8 entry — this file is now the sole change-history record.
- Mirrored the same two removals into the Notion page.
- Process/docs only — no user-facing change, no `USER_CHANGELOG` entry.
- Implements `intent/done/009-tool-docs-history-cleanup.md`.

## 2026-09-17 — Development workflow improvements (007)

- Requirement branches now follow the [Conventional Branch](https://conventionalbranch.org)
  spec: `<type>/NNN-slug` (e.g. `feature/007-dev-workflow-improvements`,
  `bugfix/006-mobile-data-menu-overflow`) instead of bare `NNN-slug` —
  superseding the ad-hoc `bug/NNN-slug` convention 006 introduced below,
  which predates this requirement.
- Documented the branch-protection settings `main` requires (PR required,
  `test-engine` status check required, no bypass) — a manual GitHub
  setting, since no tool available in this environment can apply it.
- Gathering intent now requires running the `grill-me`/`grilling` skill
  first, so `intent/NNN-slug.md` records resolved decisions rather than a
  restated request.
- Added `.claude/skills/grill-me/`, `.claude/skills/grilling/` (MIT, ©
  Matt Pocock) and `.claude/skills/conventional-branch/` (CC BY 4.0) to
  the repo.
- Process/tooling only — no user-facing change, no `USER_CHANGELOG` entry.
- Implements `intent/done/007-dev-workflow-improvements.md`.

## 2026-09-17 — Fix Data menu overflowing off-screen on narrow phones (006)

- The Export/Import/What's new panel (`SettingsMenu`) anchored itself with
  `right: 0` against its own trigger button, not the viewport. On a narrow
  phone the button sits well left of the screen's right edge, so the
  18rem-wide panel opened mostly or entirely off the left edge of the
  screen — the bug the CSS added for `w-72`/`right-0` in 005 made *visible*
  but didn't actually fix, since that only supplied the missing width/
  position values, not correct positioning at narrow widths.
- Fixed with a dedicated `.settings-popover` class: unchanged
  absolute/right-0/18rem positioning at `sm` and above, but a `max-width:
  639px` media query switches it to a `fixed` panel inset 1rem from the
  left/right/top of the viewport instead, so it's always fully on-screen
  regardless of where the trigger button sits in the wrapped header row.
- Verified in a headless-browser pass at 320px, 375px and 1280px widths,
  covering both the menu and What's new views.
- `sw.js` cache bumped v6 → v7; `docs/TOOL_DOCUMENTATION.md` updated (§8
  Build history).
- Also updated `CLAUDE.md`/`CONTRIBUTING.md`: bug fixes now explicitly go
  through the same intent-first lifecycle as any other requirement, with
  a `bug/NNN-slug` branch-naming convention to tell bug branches apart
  from feature branches.
- Implements `intent/done/006-mobile-data-menu-overflow.md`.

## 2026-09-17 — User-facing changelog (005)

- Added a **What's new** link to the ⚙ Data menu — a plain-language,
  in-app history of user-facing changes, newest first. Not GitHub
  Releases (reconsidered mid-flight — see intent's Revision note): stays
  inside the app's offline/self-contained boundary instead.
- Version labels reuse the `sw.js` cache version, with intentional gaps
  for merges that weren't user-facing (per the inclusion rule this
  requirement introduces — see `CLAUDE.md`).
- Backfilled entries for `v3` (002), `v4` (003) and `v5` (004);
  `USER_CHANGELOG` gets a new entry in the same PR as any future
  user-facing change, going forward.
- Found and fixed two more Tailwind utilities with no CSS behind them
  (`w-72`, `right-0`, both already in `SettingsMenu` since 004, silently
  doing nothing) — same class of bug as 003's `min-w-0`/`break-words`/
  `max-h-40`, hand-patched the same way.
- `docs/TOOL_DOCUMENTATION.md` updated (§3.8 new, §8 Build history).
- `CLAUDE.md`/`CONTRIBUTING.md` updated with the new conditional
  same-PR step.
- Implements `intent/done/005-user-facing-changelog.md`.

## 2026-09-17 — JSON import/export (004)

- Added an **⚙ Data** menu to the header with **Export plan** (downloads a
  `retirement-plan-YYYY-MM-DD.json` of your current inputs, plus a
  `schemaVersion` field) and **Import plan** (file picker → validate →
  confirm-before-overwrite → per-field-tolerant apply).
- A plaintext-data warning shows every time the panel is open, not just
  once — a deliberate choice over a one-time/dismissible notice.
- Import is full-overwrite-on-confirm only, no merge; a field missing from
  the imported file leaves the current value untouched rather than
  resetting it, and an unrecognised field is silently ignored.
- `migratePerson()` runs on import as well as on initial load, so an old
  single-ISA-shape export still restores correctly.
- `docs/TOOL_DOCUMENTATION.md` updated (§3.7 new, §7 limitation #9 and
  roadmap, §8 Build history).
- Implements `intent/done/004-json-import-export.md`.

## 2026-09-16 — Mobile sticky summary bar (003)

- **Only the three summary boxes (Pot/Income/Living Standard) stay pinned
  on scroll now**, not the whole header — the title and Reset/Partner
  buttons scroll away normally, freeing up screen space for sliders.
  Applies at every viewport width.
- **Fixed mobile squashing**: summary values now wrap instead of being
  clipped, via `min-w-0` + `break-words` on each box and a raised
  `max-h-40` cap (was a hard `max-h-24` that cut off longer values).
- Value text drops to `text-xs` on mobile (`md:` and up unchanged) so
  common values (a 7-figure pot, any PLSA Living Standard label) wrap
  cleanly at word boundaries rather than mid-word.
- `docs/TOOL_DOCUMENTATION.md` updated (§5.1, §8 Build history).
- Implements `intent/done/003-mobile-sticky-summary-bar.md`.

## 2026-09-16 — Extra savings accounts (002)

- Replaced each person's single blended ISA field with **Cash ISA**,
  **Stocks & Shares ISA** and **LISA** sub-accounts, plus a free-form,
  add/remove list of **other savings** accounts.
- **LISA bonus**: contributions get an automatic 25% government top-up.
- **LISA age-60 gate**: LISA balances can't fund a spending gap before 60,
  though they still accrue contributions, bonus and growth throughout.
- **Fixed drawdown order** — other savings → Cash ISA → S&S ISA → LISA —
  replacing the old single proportional ISA draw.
- **Allowance warnings** for combined ISA/LISA contributions over £20,000
  and LISA contributions over £4,000 (warning-only, not hard-capped).
- **Migration**: existing saved plans map their old single ISA balance onto
  the new Stocks & Shares ISA field rather than losing data.
- `docs/TOOL_DOCUMENTATION.md` and `test-engine.js` updated throughout.
- Implements `intent/done/002-extra-savings-accounts.md`.

## 2026-09-15 — Engine test harness (001)

- Added `tests/test-engine.js`, a dependency-free `node` script that
  extracts `projectJoint()` straight out of `index.html` (via
  `// ENGINE-EXTRACT-START` / `// ENGINE-EXTRACT-END` markers) and asserts
  the full `docs/TOOL_DOCUMENTATION.md` §5.4 verification checklist —
  lump-sum split, the 4% rule, mortgage payoff timing, State Pension
  timing, joint-mode reconciliation, depletion detection, and a
  byte-for-byte individual-mode regression baseline.
- Added `.github/workflows/test-engine.yml` to run it in CI on every push
  and PR, separate from the Pages deploy workflow.
- Implements `intent/done/001-engine-test-harness.md`.

## 2026-09-15 — Initial release

- Brought the UK Retirement Planner PWA into this repository (previously a
  standalone build) and deployed it to GitHub Pages via GitHub Actions.
- Added `CLAUDE.md` project guidance and `docs/TOOL_DOCUMENTATION.md`.
- **Calculation accuracy review**, performed before this repo existed,
  caught and fixed nine defects:
  - The 25% pension lump sum was never applied to the projections —
    calculated for display only, leaving pension balances 25% overstated.
  - The 4% rule was implemented as 4% of the declining balance each year,
    rather than a fixed initial amount uprated by inflation.
  - Expenses were inconsistent between the projection and the income
    chart — one assumed the mortgage was included, the other excluded.
  - The wealth chart started one year late, showing balances after a
    year of growth instead of today's figures.
  - Retirement balances were frozen — remaining pots didn't grow after
    withdrawals, understating longevity.
  - The income chart read an always-zero field, so pension withdrawal
    bars were empty.
  - The income chart used `BarChart` with a `Line` child, so the
    expenses line silently never rendered — needed `ComposedChart`.
  - Gauge thresholds were evenly spaced but plotted on a linear scale, so
    the labels didn't line up with the colour bands.
  - PLSA and State Pension reference figures were out of date and were
    refreshed to current values.
- **Design decisions carried in from that build**: calendar-year
  anchoring (not age) so differing ages align on one chart axis; the
  pension lump sum moves into the ISA as retained capital rather than
  being treated as spent; joint household expenses start from the first
  partner's retirement (the deliberately cautious assumption); the
  mortgage stays a single shared liability rather than being split
  between partners; growth profile persists into retirement rather than
  assuming a de-risking glidepath.
