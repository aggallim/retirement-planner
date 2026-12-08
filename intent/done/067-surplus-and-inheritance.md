# 067 — Surplus income vanishes, and inheritance skips the ISA allowance

## The problem

An independent review of an "AI assistant" export (8 December 2026) found
these problems in a couple's projection. The code (`projectJoint()` and
`householdAtRetirement()` in `index.html`) confirms them.

1. **Surplus income disappears.** The pension draw is the fixed
   withdrawal-rule amount, whatever the household spends. When guaranteed
   income plus that draw, after tax, is more than spending, nothing happens
   to the excess. In the reviewed plan, after-tax income was about £116k
   against £56k of spending in 2045, and the ISA grew at exactly its
   growth rate, so the excess was simply lost. This understates what's
   left, and pushes the "money runs out" year earlier. Nothing in the spec
   says this happens; it only says so for a still-working partner's pay
   (§7 #2).
2. **Inheritance ignores the ISA allowance.** The whole inheritance is
   added to the Stocks & Shares ISA in one go (a £50k inheritance went in
   at once), although the model caps ISA contributions at £20,000 a year
   everywhere else.
3. **Headline income mixes years.** Each person's pension and savings
   income in the headline is their pot at their own retirement × the
   withdrawal rate, then labelled as income in the year everyone is
   retired, next to that year's State Pension. For whoever retired first,
   that is an amount in earlier-year pounds: the review saw savings income
   at about 4.3% of the 2039 balance instead of 5%.
4. **Life expectancy.** The plan runs to the longer life expectancy, and
   the shorter-lived person's State Pension, DB pension and tax carry on
   past their own life expectancy (there's no death event). This is a
   deliberate simplification but isn't listed in §7.

Points the review also raised that need no change: an unticked tax-free
lump sum is correctly taxed in full (the user's choice); fixed growth, no
inheritance tax and limited care costs are documented simplifications.

## Decisions (user-confirmed, 8 December 2026)

1. **Reinvest the surplus.** Each year, income from State Pension, DB
   pension and the pension draw that's left after tax and spending is
   reinvested. Each person's share (in proportion to their own after-tax
   income) goes into their S&S ISA up to the £20,000 allowance left that
   year (after their own ISA contributions and any inheritance), and the
   rest into a "General investments" pot in their other savings, growing
   at their S&S ISA rate. The withdrawal-rule draw itself and its tax are
   unchanged. A still-working partner's spare pay stays unsaved (§7 #2).
2. **Split the inheritance.** Up to the allowance left that year goes into
   the S&S ISA; the rest into the same General investments pot.
3. **Headline in one year's pounds.** Each person's first-year pension and
   savings income is raised with inflation from the year it starts to the
   year everyone is retired, the same uprating the engine applies to the
   draw.
4. **Document** the life-expectancy simplification in §7.
