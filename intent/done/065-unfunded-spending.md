# 065 — Spending that nothing pays for is ignored

## The problem

Each year the engine pays the household's spending from guaranteed income
(State Pension, DB), a working partner's pay, the fixed 4%-rule pension
draw, then savings (other savings → Cash ISA → S&S ISA → LISA from 60).
Whatever is still unpaid after that is silently dropped. Nothing records
it, and it doesn't count towards "money runs out".

"Money runs out" (`planSucceeds`, `longevity`, Monte Carlo) only checks
whether total pensions + ISAs + other savings fall below £1,000. A pension
pot that is growing, or one that can't be taken yet, keeps that total high,
so the plan reads "on track" while years of spending go unpaid.

Two ways it happens:

1. **Savings run out while the pension is still paying only the 4%-rule
   amount.** The engine never takes more from the pension than that, even
   when the ISAs are empty. The pot keeps growing while spending goes unmet.
2. **Savings run out before the pension can be taken** (minimum pension
   age, intent 064; the LISA before 60). Nothing can be drawn, so the
   whole gap is dropped. Intent 064 makes this more likely for anyone who
   retires before 57.

## How it was observed

Found while testing intent 064 (8 December 2026). In the Bridge to State
Pension table, a person aged 45 retiring at 52 had £62k–£66k of spending a
year in 2035–37 with £0 income, £0 from savings and £0 pension drawn, while
"savings left" kept rising.

Measured with the engine (single person, £35k spending, 3% inflation, 4%
withdrawal rate, otherwise the test harness defaults; unpaid = spending
minus everything paid, within the plan, over £1,000 a year):

| Plan | Verdict today | Years with unpaid spending | Unpaid, today's money |
|---|---|---|---|
| Example defaults (35, retire 65, life 81) | On track | 0 | £0 |
| Age 45, retire 60, pot £200k | **On track** | 10 (from 2053) | ~£134,000 |
| Age 45, retire 52 | Runs out 2081 | 28 (from 2034) | ~£691,000 |

The first row is the existing behaviour: plans whose savings outlast the plan
aren't affected. The second is the clearest failure: the headline says the
plan works when it pays for under two-thirds of the spending.

## Root cause

- `projectJoint()` funds spending in tiers and never records the gap left
  over after the last tier (the LISA).
- The pension isn't one of those spending tiers: its draw is fixed at the
  4%-rule amount (§4.3), by design.
- The depletion test looks at balances, not at whether spending was paid.

## Proposed decisions (recommendations; confirm in grilling before implementing)

1. **Record it.** Each row gets `unfundedSpending` (household, nominal).
   It is only added when above zero, so existing row shapes don't change.
2. **Pension as the last tier.** After the savings tiers, draw more
   from the pension of anyone whose pension is open (retired and at or
   above the minimum pension age), split by balance like the other tiers.
   The extra draw is taxable, so it is grossed up at that person's marginal
   rate so the net amount covers the gap. The 4%-rule draw stays as the
   baseline. *Alternative: no extra draw, only flag the shortfall.*
3. **Unpaid spending counts as running out.** The plan "runs out" in the
   first year (from the first retirement) with unfunded spending over
   £1,000, or when balances fall below £1,000, whichever comes first.
   This applies to the verdict, the supportable-age search, What if, What
   matters most and Monte Carlo, which all share `planSucceeds`/`longevity`.
4. **Show it.** The Bridge table gets an "Unpaid" column. The money-runs-out
   warning says when the cause is unpaid spending with money still locked
   (for example "your pension can't be taken until 57").
5. **Regression baseline.** Refresh the fixture only if decision 2
   changes it, and list the changed rows in the PR.

## Scope

- Engine (ENGINE-EXTRACT): `projectJoint`, `planSucceeds`, `longevity`
  and Monte Carlo; re-run `node tools/mcp/build-engine.mjs`; update
  `llms-full.txt`.
- `tests/test-engine.js`:
  - the three plans in the table above;
  - a locked pension with empty savings gives unfunded spending and a
    "runs out" verdict;
  - the extra pension draw (if adopted) covers the gap net of tax.
- `docs/TOOL_DOCUMENTATION.md` §4.3, §4.6, §5.4 and §7 (limitation #1(f)
  "no gross-up" is narrowed if decision 2 is adopted); `CHANGELOG.md`;
  `USER_CHANGELOG` (user-facing: verdicts can change); bump the `sw.js`
  cache and `APP_VERSION`.

## Addendum — 2026-12-08: decisions confirmed, and what the fix showed

- The owner confirmed all five proposed decisions, including the
  last-resort pension draw (decision 2).
- With decision 2 in place, the "age 45, retire 60, £200k" plan doesn't
  run out: the pension covers what the ISAs can't and the money lasts to
  2066, past the 2062 plan end. Its ~£134k "unpaid" only existed because
  the pension was never used. Plans relying on a pension they can't take
  yet (the "retire 52" row) do now run out in the first unpaid year.
- The supportable-age tests were re-tuned: a pension-only plan can't
  retire before 57 (delta −8, was −14), and the "fixable" scenarios now
  spend less than the 4%-rule draw so retiring later still fixes them.
