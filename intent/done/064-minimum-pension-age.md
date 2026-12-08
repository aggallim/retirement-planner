# 064 — Minimum pension age (55 now, 57 from 6 April 2028)

## The problem

The engine lets a person take their workplace or personal pension as soon as
they retire, whatever their age. Retirement Age can go down to 50, so a plan
that retires at 50 starts drawdown, and takes the 25% tax-free lump sum, at 50.
UK law doesn't allow that.

Observed in `projectJoint()` (`index.html`): `retired = age >= retirementAge`
decides both the lump sum and the drawdown. Nothing checks the minimum
pension age. The DB Pension Start Age slider has a hard-coded minimum of 55.
No warning covers the gap before the pension can be taken.

## The rule (checked December 2026)

- The normal minimum pension age (NMPA) is **55** today and rises to **57 on
  6 April 2028** (Finance Act 2022).
  Sources: [GOV.UK policy paper](https://www.gov.uk/government/publications/increasing-normal-minimum-pension-age/increasing-normal-minimum-pension-age),
  [HMRC PTM062215](https://www.gov.uk/hmrc-internal-manuals/pensions-tax-manual/ptm062215).
- Born before 6 April 1971: 57 or older by then, so unaffected.
- Born 6 April 1971 to 5 April 1973: can take benefits from their 55th
  birthday until 6 April 2028.
- Born after 5 April 1973: must wait until 57.
- A protected pension age (PPA) under scheme rules can keep access at 55 or
  56 after 2028. Ill-health early retirement is also an exception.
- It applies to DB schemes as well as defined contribution (DC) pensions.
  ISAs are not affected. The LISA stays at 60, which is already modelled.

## Decisions

1. **Access age from current age, not date of birth.** The app stores age
   only. If a person turns 55 before 2028 (`CURRENT_YEAR + (55 -
   currentAge) < 2028`), or is already 55 or older, their access age is 55;
   otherwise it's 57. Someone turning 55 during 2028 can't be placed
   precisely, so they get 57, the conservative choice. No birth-year input
   is added.
2. **No protected pension age override.** Not offered in Simple or
   Advanced mode. Listed as a known limitation in §7 together with
   ill-health early retirement and the exact birthday rule.
3. **Retiring early is still allowed, and modelled.** The Retirement Age
   minimum stays at 50. If someone retires before their access age:
   - pension contributions stop at retirement, but the pot keeps growing
     at the pension growth rate until the access age;
   - the tax-free lump sum and the initial 4%-rule withdrawal are set at
     whichever comes later, retirement age or access age, and the
     withdrawal is uprated by inflation from that point;
   - until then, spending is funded from other savings, the Cash ISA and the
     Stocks & Shares ISA in the existing order (the LISA from 60, as now).
4. **New warning.** "N-year gap before you can access your pension (age
   57)", on the Retirement Age field, like the State Pension gap warning.
   The bridge view also shows this gap.
5. **DB Pension Start Age** follows the person's access age as its minimum,
   in place of the hard-coded 55. A saved plan below that is clamped up on load.
6. **No further rise is modelled.** The government's aim of keeping the NMPA
   about 10 years below State Pension age isn't law, so the age stays at 57.
   The figure lives in `UK_REFERENCE` with its source, so it is easy to
   update.

## Scope of the change

- `UK_REFERENCE.minimumPensionAge` (55, 57, change date, source) and §4.7.
- Engine (`projectJoint()`, inside ENGINE-EXTRACT); then re-run
  `node tools/mcp/build-engine.mjs` and update `llms-full.txt`.
- Check that What if, What matters most, the shared-delta search and
  Monte Carlo still behave, since they all go through the engine.
- `tests/test-engine.js`:
  - retiring at 52 means no pension draw before 57, with the gap funded
    from ISAs;
  - a person aged 54 today gets 55;
  - retiring at 60 or later is unchanged.

  Refresh fixtures only where retiring before the access age changes them.
- `docs/TOOL_DOCUMENTATION.md` §3, §4.2, §4.3, §4.7, §5.4, §7;
  `CHANGELOG.md`; `USER_CHANGELOG` (user-facing); bump the `sw.js` cache
  and `APP_VERSION` to the same value.
