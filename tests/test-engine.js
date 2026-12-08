// Engine test harness for projectJoint() — spec/001-engine-test-harness.md
//
// Run (from repo root):            node tests/test-engine.js
// Regenerate the individual-mode regression baseline (deliberate, reviewed act):
//                                   node tests/test-engine.js --update-baseline
//
// How this works: projectJoint() (and the CURRENT_YEAR constant it needs) are
// pulled straight out of index.html by searching for two pairs of
// `// ENGINE-EXTRACT-START` / `// ENGINE-EXTRACT-END` marker comments and
// evaluating the extracted text in a Node vm sandbox exposing only `Math`.
// The same spans also carry the UK_REFERENCE figures object and the
// income-tax helpers from spec/018-uk-income-tax.md: taxThresholdsFor(),
// incomeTaxFor(), deflate(), lifetimeTaxTotals() and computeTaxNotes().
// Top-level `const`s (CURRENT_YEAR, UK_REFERENCE, deflate) don't become
// sandbox properties, so loadEngine() re-exports them via `var __X = X;`.
// If projectJoint or CURRENT_YEAR ever move, the markers must move with them —
// this script fails loudly (not silently) if the markers go missing, get
// mismatched, or stop bounding a runnable projectJoint().

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const INDEX_HTML_PATH = path.join(__dirname, '..', 'index.html');
const BASELINE_PATH = path.join(__dirname, 'fixtures', 'individual-baseline.json');
const START = '// ENGINE-EXTRACT-START';
const END = '// ENGINE-EXTRACT-END';

function extractEngineSource(html) {
  const starts = [];
  for (let i = html.indexOf(START); i !== -1; i = html.indexOf(START, i + START.length)) starts.push(i);
  const ends = [];
  for (let i = html.indexOf(END); i !== -1; i = html.indexOf(END, i + END.length)) ends.push(i);

  if (starts.length === 0 || ends.length === 0) {
    throw new Error(`No ENGINE-EXTRACT markers found in index.html (${starts.length} START, ${ends.length} END)`);
  }
  if (starts.length !== ends.length) {
    throw new Error(`Mismatched ENGINE-EXTRACT markers: ${starts.length} START vs ${ends.length} END`);
  }

  const marks = [
    ...starts.map((pos) => ({ pos, type: 'S' })),
    ...ends.map((pos) => ({ pos, type: 'E' }))
  ].sort((a, b) => a.pos - b.pos);

  const spans = [];
  for (let k = 0; k < marks.length; k += 2) {
    const a = marks[k];
    const b = marks[k + 1];
    if (!a || !b || a.type !== 'S' || b.type !== 'E') {
      throw new Error('ENGINE-EXTRACT markers are not correctly paired/ordered (expected alternating START, END, START, END, ...)');
    }
    spans.push(html.slice(a.pos + START.length, b.pos));
  }
  return spans.join('\n');
}

function loadEngine(html) {
  const src = extractEngineSource(html) +
    '\nvar __CURRENT_YEAR = CURRENT_YEAR;\nvar __UK_REFERENCE = UK_REFERENCE;\nvar __deflate = deflate;\n';
  const sandbox = { Math };
  const context = vm.createContext(sandbox);
  new vm.Script(src, { filename: 'index.html (extracted engine)' }).runInContext(context);

  const rawProjectJoint = sandbox.projectJoint;
  const rawMigratePerson = sandbox.migratePerson;
  const rawFindSupportableDelta = sandbox.findSupportableDelta;
  const rawComputePotBreakdown = sandbox.computePotBreakdown;
  const CURRENT_YEAR = sandbox.__CURRENT_YEAR;
  const rawTaxThresholdsFor = sandbox.taxThresholdsFor;
  const rawIncomeTaxFor = sandbox.incomeTaxFor;
  const rawLifetimeTaxTotals = sandbox.lifetimeTaxTotals;
  const rawComputeTaxNotes = sandbox.computeTaxNotes;
  const rawDeflate = sandbox.__deflate;
  const rawDbPensionOf = sandbox.dbPensionOf;
  const rawDbPensionGapYears = sandbox.dbPensionGapYears;
  const rawUkReference = sandbox.__UK_REFERENCE;

  if (typeof rawProjectJoint !== 'function') {
    throw new Error('Extraction sanity check failed: projectJoint is not a function after eval');
  }
  if (typeof rawMigratePerson !== 'function') {
    throw new Error('Extraction sanity check failed: migratePerson is not a function after eval');
  }
  if (typeof rawFindSupportableDelta !== 'function') {
    throw new Error('Extraction sanity check failed: findSupportableDelta is not a function after eval');
  }
  if (typeof rawComputePotBreakdown !== 'function') {
    throw new Error('Extraction sanity check failed: computePotBreakdown is not a function after eval');
  }
  if (typeof CURRENT_YEAR !== 'number') {
    throw new Error('Extraction sanity check failed: CURRENT_YEAR is not a number after eval');
  }
  for (const [name, fn] of [
    ['taxThresholdsFor', rawTaxThresholdsFor],
    ['incomeTaxFor', rawIncomeTaxFor],
    ['lifetimeTaxTotals', rawLifetimeTaxTotals],
    ['computeTaxNotes', rawComputeTaxNotes],
    ['deflate', rawDeflate],
    ['dbPensionOf', rawDbPensionOf],
    ['dbPensionGapYears', rawDbPensionGapYears]
  ]) {
    if (typeof fn !== 'function') {
      throw new Error(`Extraction sanity check failed: ${name} is not a function after eval`);
    }
  }
  if (!rawUkReference || typeof rawUkReference !== 'object') {
    throw new Error('Extraction sanity check failed: UK_REFERENCE is not an object after eval');
  }
  // The vm context is a separate JS realm, so objects projectJoint builds
  // there have a different Object.prototype than this script's — round-trip
  // through JSON so callers get plain objects that compare equal to fixtures
  // loaded with JSON.parse (deepStrictEqual treats cross-realm objects as
  // unequal even when every property matches).
  const projectJoint = (input) => JSON.parse(JSON.stringify(rawProjectJoint(input)));
  const migratePerson = (input) => {
    const result = rawMigratePerson(input);
    return result === undefined ? undefined : JSON.parse(JSON.stringify(result));
  };
  // findSupportableDelta returns a plain number or null — no cross-realm
  // object identity issue, so no JSON round-trip needed.
  const findSupportableDelta = (engineArgs, currentlySucceeds) => rawFindSupportableDelta(engineArgs, currentlySucceeds);
  // computePotBreakdown returns a plain object of numbers — same no-identity-issue reasoning.
  const computePotBreakdown = (people, projections, bothYear) => rawComputePotBreakdown(people, projections, bothYear);
  // spec/018: object-returning helpers get the same cross-realm JSON round
  // trip; incomeTaxFor and deflate return plain numbers.
  const taxThresholdsFor = (year, inflationRate) => JSON.parse(JSON.stringify(rawTaxThresholdsFor(year, inflationRate)));
  const incomeTaxFor = (taxableIncome, th) => rawIncomeTaxFor(taxableIncome, th);
  const lifetimeTaxTotals = (projections, firstRet, planEnd, inflationRate) =>
    JSON.parse(JSON.stringify(rawLifetimeTaxTotals(projections, firstRet, planEnd, inflationRate)));
  const computeTaxNotes = (projections, people, inflationRate, planEnd) =>
    JSON.parse(JSON.stringify(rawComputeTaxNotes(projections, people, inflationRate, planEnd)));
  const deflate = (nominalValue, targetYear, inflationRate) => rawDeflate(nominalValue, targetYear, inflationRate);
  const UK_REFERENCE = JSON.parse(JSON.stringify(rawUkReference));
  // intent/031: number-box helpers return plain numbers/strings.
  const formatNumber = (n) => sandbox.formatNumber(n);
  const parseNumberInput = (text, previous, min, max) => sandbox.parseNumberInput(text, previous, min, max);
  // intent/025: dbPensionOf returns an object (JSON round trip);
  // dbPensionGapYears returns a plain number.
  const dbPensionOf = (p) => JSON.parse(JSON.stringify(rawDbPensionOf(p)));
  const dbPensionGapYears = (p) => rawDbPensionGapYears(p);
  // intent/033: ISA/LISA cap helpers return plain objects/numbers.
  const isaContributionsFor = (p, age) => JSON.parse(JSON.stringify(sandbox.isaContributionsFor(p, age)));
  const isaContributionMax = (p, field) => sandbox.isaContributionMax(p, field);
  // 034 batch (intents 037-053): every new helper returns plain data, so one
  // generic wrapper gives each the same cross-realm JSON round trip.
  const plain = (name) => {
    if (typeof sandbox[name] !== 'function') throw new Error(`Extraction sanity check failed: ${name} is not a function after eval`);
    return (...a) => {
      const r = sandbox[name](...a);
      return r === null || typeof r !== 'object' ? r : JSON.parse(JSON.stringify(r));
    };
  };
  const batch = {};
  ['mortgageBalance', 'dbIndexFactor', 'dbPensionsOf', 'spendingPhaseFactor', 'livingStandardLevel', 'householdAtRetirement',
    'planSummary', 'applyWhatIf', 'sensitivityAnalysis', 'runMonteCarlo', 'planForMode', 'planToEngineArgs', 'describeClamp', 'pensionAccessAge', 'pensionStartAge'].forEach((n) => { batch[n] = plain(n); });
  return {
    batch,
    isaContributionsFor, isaContributionMax,
    projectJoint, migratePerson, findSupportableDelta, computePotBreakdown, CURRENT_YEAR,
    taxThresholdsFor, incomeTaxFor, lifetimeTaxTotals, computeTaxNotes, deflate, UK_REFERENCE,
    dbPensionOf, dbPensionGapYears, formatNumber, parseNumberInput
  };
}

let projectJoint, migratePerson, findSupportableDelta, computePotBreakdown, CURRENT_YEAR;
let taxThresholdsFor, incomeTaxFor, lifetimeTaxTotals, computeTaxNotes, deflate, UK_REFERENCE;
let dbPensionOf, dbPensionGapYears, formatNumber, parseNumberInput;
let isaContributionsFor, isaContributionMax;
let batch;
try {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  ({
    projectJoint, migratePerson, findSupportableDelta, computePotBreakdown, CURRENT_YEAR,
    taxThresholdsFor, incomeTaxFor, lifetimeTaxTotals, computeTaxNotes, deflate, UK_REFERENCE,
    dbPensionOf, dbPensionGapYears, formatNumber, parseNumberInput,
    isaContributionsFor, isaContributionMax, batch
  } = loadEngine(html));
} catch (err) {
  console.error('FATAL: could not extract a runnable projectJoint() from index.html');
  console.error(err.message);
  process.exit(1);
}

// Test input mirrors makePerson()'s defaults — intentionally hardcoded here,
// not extracted from index.html, since it's test input rather than engine logic.
const DEFAULT_PERSON = {
  name: 'You',
  currentAge: 35,
  retirementAge: 65,
  lifeExpectancy: 95,
  statePensionAge: 67,
  statePensionAmount: 12548,
  cashIsaBalance: 0,
  cashIsaContribution: 0,
  cashIsaGrowth: 2,
  ssIsaBalance: 25000,
  ssIsaContribution: 500,
  ssIsaGrowth: 5,
  lisaBalance: 0,
  lisaContribution: 0,
  lisaGrowth: 5,
  otherSavings: [],
  pensionPot: 80000,
  pensionContribution: 400,
  employerContribution: 300,
  pensionGrowth: 6,
  takeLumpSum: true,
  inheritanceAmount: 0,
  inheritanceAge: 70
};
const person = (overrides) => ({ ...DEFAULT_PERSON, ...overrides });

// Scenario A — solo, one year to retirement, no contributions/mortgage/inheritance.
// Covers: opening balances, lump sum split, 4%-rule fixed-then-uprated (not recalculated).
const SCENARIO_A = {
  inflationRate: 3,
  withdrawalRate: 4,
  annualExpenses: 20000,
  healthcareCosts: 0,
  mortgagePayment: 0,
  mortgageYears: 0,
  person1: person({
    currentAge: 64,
    retirementAge: 65,
    statePensionAge: 67,
    statePensionAmount: 12548,
    ssIsaBalance: 10000,
    ssIsaContribution: 0,
    ssIsaGrowth: 5,
    pensionPot: 100000,
    pensionContribution: 0,
    employerContribution: 0,
    pensionGrowth: 6,
    takeLumpSum: true,
    inheritanceAmount: 0,
    inheritanceAge: 999
  }),
  person2: null
};

// Scenario B — solo accumulation, far from retirement, real contributions.
// Covers: monthly compounding, checked against an independent closed-form annuity formula.
const SCENARIO_B = {
  inflationRate: 0,
  withdrawalRate: 4,
  annualExpenses: 0,
  healthcareCosts: 0,
  mortgagePayment: 0,
  mortgageYears: 0,
  person1: person({
    currentAge: 30,
    retirementAge: 65,
    ssIsaBalance: 20000,
    ssIsaContribution: 400,
    ssIsaGrowth: 5,
    pensionPot: 50000,
    pensionContribution: 500,
    employerContribution: 300,
    pensionGrowth: 6
  }),
  person2: null
};

// Scenario C — solo, already retired at y=0, short mortgage, zero inflation.
// Covers: mortgage clears in exactly the specified year; target expenses drop it after.
const SCENARIO_C = {
  inflationRate: 0,
  withdrawalRate: 4,
  annualExpenses: 20000,
  healthcareCosts: 0,
  mortgagePayment: 1000,
  mortgageYears: 3,
  person1: person({
    currentAge: 66,
    retirementAge: 65,
    pensionPot: 500000,
    ssIsaBalance: 100000,
    statePensionAmount: 0,
    statePensionAge: 67,
    ssIsaContribution: 0,
    pensionContribution: 0,
    employerContribution: 0
  }),
  person2: null
};

// Scenario D — solo, State Pension eligibility crosses mid-projection.
// Covers: State Pension starts in the correct year, inflated from today (not from SP-start age).
const SCENARIO_D = {
  inflationRate: 2,
  withdrawalRate: 4,
  annualExpenses: 10000,
  healthcareCosts: 0,
  mortgagePayment: 0,
  mortgageYears: 0,
  person1: person({
    currentAge: 64,
    retirementAge: 65,
    statePensionAge: 67,
    statePensionAmount: 10000,
    pensionPot: 0,
    ssIsaBalance: 50000,
    ssIsaContribution: 0,
    pensionContribution: 0,
    employerContribution: 0
  }),
  person2: null
};

// Scenario E — couple, asymmetric ages/balances/rates.
// Covers: joint combined totals reconcile against the sum of individual pots.
const SCENARIO_E = {
  inflationRate: 2.5,
  withdrawalRate: 4,
  annualExpenses: 30000,
  healthcareCosts: 3000,
  mortgagePayment: 800,
  mortgageYears: 10,
  person1: person({
    currentAge: 50,
    retirementAge: 65,
    pensionPot: 150000,
    ssIsaBalance: 30000,
    pensionGrowth: 6,
    ssIsaGrowth: 5,
    pensionContribution: 400,
    employerContribution: 300,
    ssIsaContribution: 200,
    statePensionAmount: 11000
  }),
  person2: person({
    currentAge: 48,
    retirementAge: 63,
    pensionPot: 90000,
    ssIsaBalance: 20000,
    pensionGrowth: 5,
    ssIsaGrowth: 4,
    pensionContribution: 300,
    employerContribution: 200,
    ssIsaContribution: 150,
    statePensionAmount: 9500
  })
};

// Scenario F — solo, deliberately under-funded (tiny pot, high expenses, no contributions).
// Covers: depletion (combined pension + ISA < £1,000) detected from first retirement onward.
const SCENARIO_F = {
  inflationRate: 2,
  withdrawalRate: 4,
  annualExpenses: 40000,
  healthcareCosts: 0,
  mortgagePayment: 0,
  mortgageYears: 0,
  person1: person({
    currentAge: 60,
    retirementAge: 61,
    pensionPot: 5000,
    pensionGrowth: 0, // no growth to outrun the withdrawal — guarantees depletion within the horizon
    ssIsaBalance: 0,
    statePensionAge: 67,
    statePensionAmount: 0,
    pensionContribution: 0,
    employerContribution: 0,
    ssIsaContribution: 0
  }),
  person2: null
};

// Scenario G — solo accumulation, LISA contributions only.
// Covers: the 25% government bonus is applied to LISA contributions before compounding.
const SCENARIO_G = {
  inflationRate: 0,
  withdrawalRate: 4,
  annualExpenses: 0,
  healthcareCosts: 0,
  mortgagePayment: 0,
  mortgageYears: 0,
  person1: person({
    currentAge: 30,
    retirementAge: 65,
    lisaBalance: 4000,
    lisaContribution: 300,
    lisaGrowth: 5,
    pensionPot: 0,
    pensionContribution: 0,
    employerContribution: 0
  }),
  person2: null
};

// Scenario H — solo, already retired before 60, funds only in the LISA, flat growth.
// Covers: the LISA is excluded from drawdown before age 60 and becomes drawable from age 60.
const SCENARIO_LISA_GATE = {
  inflationRate: 0,
  withdrawalRate: 4,
  annualExpenses: 1000,
  healthcareCosts: 0,
  mortgagePayment: 0,
  mortgageYears: 0,
  person1: person({
    currentAge: 58,
    retirementAge: 58,
    lifeExpectancy: 95,
    statePensionAge: 99,
    statePensionAmount: 0,
    cashIsaBalance: 0,
    cashIsaContribution: 0,
    ssIsaBalance: 0,
    ssIsaContribution: 0,
    lisaBalance: 10000,
    lisaContribution: 0,
    lisaGrowth: 0,
    pensionPot: 0,
    pensionContribution: 0,
    employerContribution: 0,
    pensionGrowth: 0
  }),
  person2: null
};

// Scenario I — solo, already retired at 61 (LISA always age-eligible), flat growth,
// money in all four tiers, expenses sized to only partially drain each tier in turn.
// Covers: fixed drawdown order — other savings, then Cash ISA, then S&S ISA, then LISA.
const SCENARIO_DRAW_ORDER = {
  inflationRate: 0,
  withdrawalRate: 4,
  annualExpenses: 2500,
  healthcareCosts: 0,
  mortgagePayment: 0,
  mortgageYears: 0,
  person1: person({
    currentAge: 61,
    retirementAge: 61,
    lifeExpectancy: 95,
    statePensionAge: 99,
    statePensionAmount: 0,
    pensionPot: 0,
    pensionContribution: 0,
    employerContribution: 0,
    pensionGrowth: 0,
    cashIsaBalance: 2000,
    cashIsaContribution: 0,
    cashIsaGrowth: 0,
    ssIsaBalance: 3000,
    ssIsaContribution: 0,
    ssIsaGrowth: 0,
    lisaBalance: 4000,
    lisaContribution: 0,
    lisaGrowth: 0,
    otherSavings: [{
      id: 'other-1',
      name: 'Premium Bonds',
      balance: 1000,
      contribution: 0,
      growth: 0
    }]
  }),
  person2: null
};

// Scenario J — solo, plan already comfortably succeeds today (a pension pot
// far larger than needed at the standard withdrawal rate).
// Covers: findSupportableDelta() bidirectional search, earliest-retirement branch.
const SCENARIO_SUPPORTABLE_ALREADY_SUCCEEDS = {
  inflationRate: 2,
  withdrawalRate: 4,
  annualExpenses: 5000,
  healthcareCosts: 0,
  mortgagePayment: 0,
  mortgageYears: 0,
  person1: person({
    currentAge: 50,
    retirementAge: 65,
    lifeExpectancy: 90,
    pensionPot: 2000000,
    pensionContribution: 0,
    employerContribution: 0,
    pensionGrowth: 5,
    ssIsaBalance: 0,
    ssIsaContribution: 0,
    takeLumpSum: false
  }),
  person2: null
};

// Scenario K — solo, plan fails today but a later retirement age (within the
// existing [max(50, currentAge+1), 75] slider bounds) fixes it. Low pension
// growth (2%) relative to the fixed 4%-rule withdrawal is what makes the pot
// eventually deplete. Spending is kept below the 4%-rule draw (intent 065:
// otherwise extra pension draws empty the pot within a few years whatever
// the retirement age); delaying retirement both shrinks the years remaining
// before the (retirement-age-independent) plan horizon and lets the pot run
// a few more years before the same relative depletion catches up with it.
// Covers: findSupportableDelta() bidirectional search, fix-a-failing-plan
// branch, and that it returns the *smallest* delta that fixes it (verified
// against a manual scan of every delta from 1 to the bound).
const SCENARIO_SUPPORTABLE_FIXABLE = {
  inflationRate: 2,
  withdrawalRate: 4,
  annualExpenses: 4000, // at least the 4% draw: a smaller figure only failed while surplus income was lost (intent 067)
  healthcareCosts: 0,
  mortgagePayment: 0,
  mortgageYears: 0,
  person1: person({
    currentAge: 60,
    retirementAge: 61,
    lifeExpectancy: 95,
    statePensionAge: 67,
    statePensionAmount: 0,
    pensionPot: 100000,
    pensionContribution: 0,
    employerContribution: 0,
    pensionGrowth: 2,
    ssIsaBalance: 0,
    ssIsaContribution: 0,
    takeLumpSum: false
  }),
  person2: null
};

// Scenario L — couple, same shape as Scenario K, confirming the shared-delta
// search applies the same delta to both people rather than solving per-person.
const SCENARIO_SUPPORTABLE_FIXABLE_COUPLE = {
  inflationRate: 2,
  withdrawalRate: 4,
  annualExpenses: 4000, // at least the 4% draw: a smaller figure only failed while surplus income was lost (intent 067)
  healthcareCosts: 0,
  mortgagePayment: 0,
  mortgageYears: 0,
  person1: person({
    currentAge: 60,
    retirementAge: 61,
    lifeExpectancy: 95,
    statePensionAge: 67,
    statePensionAmount: 0,
    pensionPot: 60000,
    pensionContribution: 0,
    employerContribution: 0,
    pensionGrowth: 2,
    ssIsaBalance: 0,
    ssIsaContribution: 0,
    takeLumpSum: false
  }),
  person2: person({
    currentAge: 58,
    retirementAge: 61,
    lifeExpectancy: 93,
    statePensionAge: 67,
    statePensionAmount: 0,
    pensionPot: 60000,
    pensionContribution: 0,
    employerContribution: 0,
    pensionGrowth: 2,
    ssIsaBalance: 0,
    ssIsaContribution: 0,
    takeLumpSum: false
  })
};

// Scenario M — couple, staggered retirement ages, identical per-category
// contribution rates for both people so their contribution totals differ
// only by years-of-eligibility, not by rate.
// Covers (spec/013-wave-1-bundle.md §11): computePotBreakdown()'s
// reconciliation identity in couple mode; withdrawals provably nonzero
// before bothYear (person1 retires at bothYear-14, person2 at bothYear);
// the pension-contribution cap (person1's combined monthly pension +
// employer contribution is above the £60,000/yr cap); and that each
// person's contribution years stop at their own retirementAge, not bothYear
// (person1 only has 1 year of eligibility, person2 has 15, at the same
// monthly rate for every other account).
const SCENARIO_POT_BREAKDOWN_COUPLE = {
  inflationRate: 2,
  withdrawalRate: 4,
  annualExpenses: 25000,
  healthcareCosts: 1500,
  mortgagePayment: 0,
  mortgageYears: 0,
  person1: person({
    currentAge: 60,
    retirementAge: 61, // 1 year of contribution eligibility
    lifeExpectancy: 90,
    statePensionAge: 67,
    statePensionAmount: 8000,
    pensionPot: 150000,
    pensionContribution: 3000, // combined with employerContribution, above the £60k/yr cap
    employerContribution: 2500,
    pensionGrowth: 4,
    cashIsaBalance: 5000,
    cashIsaContribution: 100,
    cashIsaGrowth: 2,
    ssIsaBalance: 20000,
    ssIsaContribution: 100,
    ssIsaGrowth: 3,
    lisaBalance: 0,
    lisaContribution: 50,
    lisaGrowth: 5,
    otherSavings: [],
    takeLumpSum: true,
    inheritanceAmount: 0,
    inheritanceAge: 999
  }),
  person2: person({
    currentAge: 50,
    retirementAge: 65, // 15 years of contribution eligibility, same rates as person1 below
    lifeExpectancy: 95,
    statePensionAge: 67,
    statePensionAmount: 9000,
    pensionPot: 120000,
    pensionContribution: 400,
    employerContribution: 300,
    pensionGrowth: 5,
    cashIsaBalance: 3000,
    cashIsaContribution: 100,
    cashIsaGrowth: 2,
    ssIsaBalance: 15000,
    ssIsaContribution: 100,
    ssIsaGrowth: 4,
    lisaBalance: 2000,
    lisaContribution: 50,
    lisaGrowth: 5,
    otherSavings: [{
      id: 'other-1',
      name: 'Premium Bonds',
      balance: 1000,
      contribution: 20,
      growth: 3
    }],
    takeLumpSum: true,
    inheritanceAmount: 0,
    inheritanceAge: 999
  })
};

// Individual-mode regression baseline — a fully-literal, self-documenting
// scenario using the app's own real default input values. Regenerating this
// fixture (via --update-baseline) is a deliberate, reviewed act, never done
// automatically by a normal test run.
const BASELINE_INPUT = {
  inflationRate: 3,
  withdrawalRate: 4,
  annualExpenses: 35000,
  healthcareCosts: 2000,
  mortgagePayment: 1200,
  mortgageYears: 15,
  person1: {
    name: 'You',
    currentAge: 35,
    retirementAge: 65,
    lifeExpectancy: 95,
    statePensionAge: 67,
    statePensionAmount: 12548,
    cashIsaBalance: 0,
    cashIsaContribution: 0,
    cashIsaGrowth: 2,
    ssIsaBalance: 25000,
    ssIsaContribution: 500,
    ssIsaGrowth: 5,
    lisaBalance: 0,
    lisaContribution: 0,
    lisaGrowth: 5,
    otherSavings: [],
    pensionPot: 80000,
    pensionContribution: 400,
    employerContribution: 300,
    pensionGrowth: 6,
    takeLumpSum: true,
    inheritanceAmount: 0,
    inheritanceAge: 70
  },
  person2: null
};

const UPDATE_BASELINE = process.argv.includes('--update-baseline');

let pass = 0;
let fail = 0;
function check(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    pass++;
  } catch (err) {
    console.log(`✗ ${name}`);
    console.log(`  ${err.message}`);
    fail++;
  }
}

check('Opening balances appear at the current age with no phantom year of growth', () => {
  const data = projectJoint(SCENARIO_A);
  assert.strictEqual(data[0].p1Pension, 100000);
  assert.strictEqual(data[0].p1Isa, 10000);
});

check('Monthly compounding matches an independently-computed manual calculation exactly', () => {
  const data = projectJoint(SCENARIO_B);
  const { pensionPot, pensionGrowth, pensionContribution, employerContribution, ssIsaBalance, ssIsaGrowth, ssIsaContribution } =
    SCENARIO_B.person1;

  const mPenG = Math.pow(1 + pensionGrowth / 100, 1 / 12) - 1;
  const mSsIsaG = Math.pow(1 + ssIsaGrowth / 100, 1 / 12) - 1;
  const cm = pensionContribution + employerContribution; // below the £60k/yr cap in this scenario

  const expectedPension = Math.round(pensionPot * Math.pow(1 + mPenG, 12) + cm * ((Math.pow(1 + mPenG, 12) - 1) / mPenG));
  const expectedIsa = Math.round(ssIsaBalance * Math.pow(1 + mSsIsaG, 12) + ssIsaContribution * ((Math.pow(1 + mSsIsaG, 12) - 1) / mSsIsaG));

  assert.strictEqual(data[1].p1Pension, expectedPension);
  assert.strictEqual(data[1].p1Isa, expectedIsa);
});

check('The 25% lump sum leaves precisely 75% of the pre-lump-sum balance in the pension, and the other 25% lands in the ISA', () => {
  const data = projectJoint(SCENARIO_A);
  const { pensionPot, pensionGrowth, ssIsaBalance, ssIsaGrowth } = SCENARIO_A.person1;
  // With zero contributions, a year of monthly compounding reconstructs the
  // plain annual growth rate exactly, so both balances grow by the stated
  // rate over the one pre-retirement year before the lump sum is applied.
  const preLumpPension = Math.round(pensionPot * (1 + pensionGrowth / 100));
  const preLumpIsa = Math.round(ssIsaBalance * (1 + ssIsaGrowth / 100));
  const lump = preLumpPension * 0.25;

  assert.strictEqual(data[1].p1Pension, Math.round(preLumpPension - lump));
  assert.strictEqual(data[1].p1Isa, preLumpIsa + lump);
});

check('The 4% rule fixes the withdrawal amount in the retirement year and uprates it by inflation thereafter, not recalculated as a percentage of the declining balance', () => {
  const data = projectJoint(SCENARIO_A);
  const yearOneWithdrawal = data[1].pensionWithdrawal;
  // data[1].p1Pension is the post-lump-sum balance for the retirement year,
  // recorded before that year's withdrawal is subtracted (the subtraction is
  // applied when computing the *next* row's opening balance) — so it's
  // exactly the balance the 4% was taken from.
  assert.strictEqual(yearOneWithdrawal, Math.round(data[1].p1Pension * (SCENARIO_A.withdrawalRate / 100)));

  const yearTwoWithdrawal = data[2].pensionWithdrawal;
  const expectedYearTwo = Math.round(yearOneWithdrawal * (1 + SCENARIO_A.inflationRate / 100));
  assert.strictEqual(yearTwoWithdrawal, expectedYearTwo);

  // Negative check: must NOT be recalculated as 4% of the (now smaller) declining balance.
  const wrongRecalculation = Math.round(data[2].p1Pension * (SCENARIO_A.withdrawalRate / 100));
  assert.notStrictEqual(yearTwoWithdrawal, wrongRecalculation);
});

check('Mortgage debt clears in exactly the specified year, and mortgage payments drop out of target expenses from that year onward', () => {
  const data = projectJoint(SCENARIO_C);
  assert.ok(data[0].mortgage < 0);
  assert.ok(data[1].mortgage < 0);
  assert.ok(data[2].mortgage < 0);
  assert.strictEqual(data[3].mortgage, 0);

  const mortgageAnnual = SCENARIO_C.mortgagePayment * 12;
  assert.strictEqual(data[2].targetExpenses - SCENARIO_C.annualExpenses, mortgageAnnual);
  assert.strictEqual(data[3].targetExpenses - SCENARIO_C.annualExpenses, 0);
});

check('The State Pension starts in the correct year for each person and is correctly inflation-uprated from today', () => {
  const data = projectJoint(SCENARIO_D);
  // ages 64,65,66 -> below statePensionAge 67
  assert.strictEqual(data[0].statePension, 0);
  assert.strictEqual(data[1].statePension, 0);
  assert.strictEqual(data[2].statePension, 0);
  // age 67 at y=3
  const expected = Math.round(SCENARIO_D.person1.statePensionAmount * Math.pow(1 + SCENARIO_D.inflationRate / 100, 3));
  assert.strictEqual(data[3].statePension, expected);
});

check('Joint-mode combined totals reconcile exactly against the sum of the two individual pots', () => {
  const data = projectJoint(SCENARIO_E);
  for (const row of data) {
    assert.strictEqual(row.totalPension, row.p1Pension + row.p2Pension);
    assert.strictEqual(row.totalIsa, row.p1Isa + row.p2Isa);
    assert.strictEqual(row.p1Total, row.p1Pension + row.p1Isa);
    assert.strictEqual(row.p2Total, row.p2Pension + row.p2Isa);
    assert.strictEqual(row.p1Total + row.p2Total, row.totalPension + row.totalIsa);
  }
});

check('Depletion (combined pension + ISA < £1,000, from first retirement onward) is detected correctly in a deliberately under-funded scenario', () => {
  const data = projectJoint(SCENARIO_F);
  const { currentAge, retirementAge } = SCENARIO_F.person1;
  const firstRetYear = CURRENT_YEAR + (retirementAge - currentAge);

  const beforeRetirement = data.filter((row) => row.year < firstRetYear);
  for (const row of beforeRetirement) {
    assert.ok(row.totalPension + row.totalIsa >= 1000, `unexpected pre-retirement depletion in year ${row.year}`);
  }

  const fromRetirement = data.filter((row) => row.year >= firstRetYear);
  const depleted = fromRetirement.some((row) => row.totalPension + row.totalIsa < 1000);
  assert.ok(depleted, 'expected the under-funded scenario to deplete at some point from retirement onward');
});

check('LISA contributions receive exactly a 25% government top-up before compounding', () => {
  const data = projectJoint(SCENARIO_G);
  const { lisaBalance, lisaGrowth, lisaContribution } = SCENARIO_G.person1;
  const mLisaG = Math.pow(1 + lisaGrowth / 100, 1 / 12) - 1;
  const expectedLisa = Math.round(lisaBalance * Math.pow(1 + mLisaG, 12) + lisaContribution * 1.25 * ((Math.pow(1 + mLisaG, 12) - 1) / mLisaG));
  assert.strictEqual(data[1].p1Lisa, expectedLisa);
});

check('LISA balance is never drawn before age 60, and becomes drawable from age 60', () => {
  const data = projectJoint(SCENARIO_LISA_GATE);
  // ages 58, 59: LISA excluded from drawdown even though it's the only money available.
  assert.strictEqual(data[0].p1Lisa, 10000);
  assert.strictEqual(data[0].isaWithdrawal, 0);
  assert.strictEqual(data[1].p1Lisa, 10000);
  assert.strictEqual(data[1].isaWithdrawal, 0);
  // age 60: now eligible, drawn to cover the gap.
  assert.strictEqual(data[2].p1Lisa, 10000);
  assert.strictEqual(data[2].isaWithdrawal, 1000);
  // age 61: draw continues from the reduced balance.
  assert.strictEqual(data[3].p1Lisa, 9000);
  assert.strictEqual(data[3].isaWithdrawal, 1000);
});

check('Fixed drawdown order: other savings, then Cash ISA, then Stocks & Shares ISA, then LISA', () => {
  const data = projectJoint(SCENARIO_DRAW_ORDER);
  // Year 0: the £2,500 gap drains other savings (£1,000) fully, then partially draws
  // Cash ISA (£1,500 of £2,000) — S&S ISA and LISA aren't touched while Cash ISA still has funds.
  assert.strictEqual(data[0].p1OtherSavings, 1000);
  assert.strictEqual(data[0].p1CashIsa, 2000);
  assert.strictEqual(data[0].p1SsIsa, 3000);
  assert.strictEqual(data[0].p1Lisa, 4000);
  assert.strictEqual(data[0].otherSavingsWithdrawal, 1000);
  assert.strictEqual(data[0].isaWithdrawal, 1500);

  // Year 1: other savings already empty; Cash ISA's last £500 drains, then S&S ISA
  // covers the rest (£2,000 of £3,000) — S&S ISA is only touched once Cash ISA is empty.
  assert.strictEqual(data[1].p1OtherSavings, 0);
  assert.strictEqual(data[1].p1CashIsa, 500);
  assert.strictEqual(data[1].p1SsIsa, 3000);
  assert.strictEqual(data[1].p1Lisa, 4000);
  assert.strictEqual(data[1].otherSavingsWithdrawal, 0);
  assert.strictEqual(data[1].isaWithdrawal, 2500);

  // Year 2: Cash ISA now empty; S&S ISA's last £1,000 drains, then LISA covers the
  // rest (£1,500) — LISA is only touched once every other tier is empty.
  assert.strictEqual(data[2].p1CashIsa, 0);
  assert.strictEqual(data[2].p1SsIsa, 1000);
  assert.strictEqual(data[2].p1Lisa, 4000);
  assert.strictEqual(data[2].isaWithdrawal, 2500);

  // Year 3: LISA reflects year 2's £1,500 draw.
  assert.strictEqual(data[3].p1SsIsa, 0);
  assert.strictEqual(data[3].p1Lisa, 2500);
});

check('migratePerson() maps an old single-ISA save onto the new sub-account shape', () => {
  const oldShape = {
    name: 'You',
    currentAge: 40,
    isaBalance: 12345,
    isaContribution: 250,
    isaGrowth: 4,
    pensionPot: 90000
  };
  const migrated = migratePerson(oldShape);
  assert.strictEqual(migrated.ssIsaBalance, 12345);
  assert.strictEqual(migrated.ssIsaContribution, 250);
  assert.strictEqual(migrated.ssIsaGrowth, 4);
  assert.strictEqual(migrated.cashIsaBalance, 0);
  assert.strictEqual(migrated.cashIsaContribution, 0);
  assert.strictEqual(migrated.lisaBalance, 0);
  assert.strictEqual(migrated.lisaContribution, 0);
  assert.deepStrictEqual(migrated.otherSavings, []);
  assert.strictEqual(migrated.name, 'You');
  assert.strictEqual(migrated.pensionPot, 90000);
  assert.strictEqual(migrated.isaBalance, undefined);
});

check('migratePerson() is a no-op on an already-new-shape save, and on undefined', () => {
  const newShape = { ...DEFAULT_PERSON };
  assert.deepStrictEqual(migratePerson(newShape), newShape);
  assert.strictEqual(migratePerson(undefined), undefined);
});

// Same £1,000/first-retirement/longer-life-expectancy rule findSupportableDelta
// itself uses (spec/done/011-can-i-retire-headline.md) — hand-rolled here
// rather than calling the engine's internal planSucceeds(), consistent with
// this file's existing style of re-deriving depletion from raw projectJoint()
// output (see the Depletion check above) rather than depending on unexported
// helpers.
function succeedsAt(args) {
  const data = projectJoint(args);
  const people = [args.person1, args.person2].filter(Boolean);
  const firstRet = Math.min(...people.map((p) => CURRENT_YEAR + (p.retirementAge - p.currentAge)));
  const planEnd = Math.max(...people.map((p) => CURRENT_YEAR + (p.lifeExpectancy - p.currentAge)));
  for (const row of data) {
    if (row.year < firstRet) continue;
    if (row.totalPension + row.totalIsa + row.totalOtherSavings < 1000) return row.year > planEnd;
  }
  return true;
}
// Bumps every present person's retirementAge by the same delta, mirroring
// findSupportableDelta()'s own shared-delta bump.
function bumpRetirementAge(args, delta) {
  const bump = (p) => (p ? { ...p, retirementAge: p.retirementAge + delta } : p);
  return { ...args, person1: bump(args.person1), person2: bump(args.person2) };
}

check('findSupportableDelta() finds the earliest workable retirement when the plan already succeeds', () => {
  const succeeds = succeedsAt(SCENARIO_SUPPORTABLE_ALREADY_SUCCEEDS);
  assert.strictEqual(succeeds, true, 'expected this scenario to already succeed at its current retirement age');
  const delta = findSupportableDelta(SCENARIO_SUPPORTABLE_ALREADY_SUCCEEDS, succeeds);
  // The pot is far larger than this plan needs, but it is all in a pension
  // with no savings to bridge: the pension can't be taken before 57
  // (intent 064), and spending unpaid before then counts as running out
  // (intent 065). So the earliest workable age is 57: 57 - 65 = -8.
  assert.strictEqual(delta, -8);
  assert.strictEqual(succeedsAt(bumpRetirementAge(SCENARIO_SUPPORTABLE_ALREADY_SUCCEEDS, delta)), true);
});

check('findSupportableDelta() finds the smallest fix for a plan that currently fails', () => {
  const succeeds = succeedsAt(SCENARIO_SUPPORTABLE_FIXABLE);
  assert.strictEqual(succeeds, false, 'expected this scenario to fail at its current retirement age');
  const delta = findSupportableDelta(SCENARIO_SUPPORTABLE_FIXABLE, succeeds);
  assert.strictEqual(typeof delta, 'number');
  assert.ok(delta > 0, 'expected a positive (later) delta to fix a currently-failing plan');
  // Every smaller in-range delta must still fail, or `delta` wouldn't be the smallest fix.
  for (let d = 1; d < delta; d++) {
    assert.strictEqual(succeedsAt(bumpRetirementAge(SCENARIO_SUPPORTABLE_FIXABLE, d)), false, `delta ${d} unexpectedly already fixed the plan`);
  }
  assert.strictEqual(succeedsAt(bumpRetirementAge(SCENARIO_SUPPORTABLE_FIXABLE, delta)), true);
});

check('findSupportableDelta() applies one shared delta to both people in couple mode, not two independent ones', () => {
  const succeeds = succeedsAt(SCENARIO_SUPPORTABLE_FIXABLE_COUPLE);
  assert.strictEqual(succeeds, false, 'expected this scenario to fail at its current retirement ages');
  const delta = findSupportableDelta(SCENARIO_SUPPORTABLE_FIXABLE_COUPLE, succeeds);
  assert.ok(delta > 0, 'expected a positive (later) delta to fix a currently-failing plan');
  const bumped = bumpRetirementAge(SCENARIO_SUPPORTABLE_FIXABLE_COUPLE, delta);
  // The same delta was applied to both people, not solved independently.
  assert.strictEqual(bumped.person1.retirementAge, SCENARIO_SUPPORTABLE_FIXABLE_COUPLE.person1.retirementAge + delta);
  assert.strictEqual(bumped.person2.retirementAge, SCENARIO_SUPPORTABLE_FIXABLE_COUPLE.person2.retirementAge + delta);
  assert.strictEqual(succeedsAt(bumped), true);
});

check('findSupportableDelta() returns null when no in-range delta fixes a failing plan', () => {
  const succeeds = succeedsAt(SCENARIO_F);
  assert.strictEqual(succeeds, false, 'expected the deliberately under-funded Scenario F to fail');
  assert.strictEqual(findSupportableDelta(SCENARIO_F, succeeds), null);
});

// computePotBreakdown()'s own household.totalPot row-lookup rule
// (index.html's `household` useMemo) — mirrored here rather than depending
// on an unexported helper, consistent with this file's style elsewhere.
function bothYearFor(args) {
  const people = [args.person1, args.person2].filter(Boolean);
  return Math.max(...people.map((p) => CURRENT_YEAR + (p.retirementAge - p.currentAge)));
}
function householdTotalPot(data, bothYear) {
  const row = data.find((r) => r.year === bothYear) || data[data.length - 1];
  return row.totalPension + row.totalIsa + row.totalOtherSavings;
}

check('computePotBreakdown() reconciles against household.totalPot in individual mode', () => {
  const data = projectJoint(BASELINE_INPUT);
  const bothYear = bothYearFor(BASELINE_INPUT);
  const breakdown = computePotBreakdown([BASELINE_INPUT.person1], data, bothYear);
  assert.strictEqual(
    breakdown.startingBalance + breakdown.contributions + breakdown.growth - breakdown.withdrawals,
    breakdown.totalPot
  );
  assert.strictEqual(breakdown.totalPot, householdTotalPot(data, bothYear));
});

check('computePotBreakdown() reconciles against household.totalPot in couple mode, with nonzero withdrawals before bothYear', () => {
  const data = projectJoint(SCENARIO_POT_BREAKDOWN_COUPLE);
  const bothYear = bothYearFor(SCENARIO_POT_BREAKDOWN_COUPLE);
  const breakdown = computePotBreakdown(
    [SCENARIO_POT_BREAKDOWN_COUPLE.person1, SCENARIO_POT_BREAKDOWN_COUPLE.person2],
    data,
    bothYear
  );
  assert.strictEqual(
    breakdown.startingBalance + breakdown.contributions + breakdown.growth - breakdown.withdrawals,
    breakdown.totalPot
  );
  assert.strictEqual(breakdown.totalPot, householdTotalPot(data, bothYear));

  // person1 retires 14 years before bothYear (person2's later retirement) —
  // confirms withdrawals accrue before bothYear, not only at/after it.
  const withdrawalsBeforeBothYear = data
    .filter((r) => r.year < bothYear)
    .reduce((s, r) => s + r.pensionWithdrawal + r.isaWithdrawal + r.otherSavingsWithdrawal, 0);
  assert.ok(withdrawalsBeforeBothYear > 0, 'expected nonzero withdrawals before bothYear in a staggered-retirement couple');
  assert.strictEqual(breakdown.withdrawals, withdrawalsBeforeBothYear);
});

check('computePotBreakdown() caps pension contributions at £60,000/year, and stops each person\'s contribution years at their own retirementAge', () => {
  const { person1: p1, person2: p2 } = SCENARIO_POT_BREAKDOWN_COUPLE;
  const data = projectJoint(SCENARIO_POT_BREAKDOWN_COUPLE);
  const bothYear = bothYearFor(SCENARIO_POT_BREAKDOWN_COUPLE);
  const breakdown = computePotBreakdown([p1, p2], data, bothYear);

  const cap = 60000;
  const years1 = p1.retirementAge - p1.currentAge; // 1
  const years2 = p2.retirementAge - p2.currentAge; // 15

  // p1's combined pension + employer contribution (£5,500/mo = £66,000/yr)
  // is above the cap, so the capped £60,000/yr (£5,000/mo) must be used.
  const pensionMonthly1 = Math.min(p1.pensionContribution + p1.employerContribution, cap / 12);
  assert.strictEqual(pensionMonthly1, cap / 12, 'expected p1\'s pension contribution to be capped');
  const uncappedPensionMonthly1 = p1.pensionContribution + p1.employerContribution;
  assert.notStrictEqual(pensionMonthly1, uncappedPensionMonthly1);

  const pensionMonthly2 = Math.min(p2.pensionContribution + p2.employerContribution, cap / 12);

  const expectedContributions =
    pensionMonthly1 * 12 * years1 + p1.cashIsaContribution * 12 * years1 + p1.ssIsaContribution * 12 * years1 +
      0 + // intent/033: p1 is 60, past the LISA age-50 contribution stop
    pensionMonthly2 * 12 * years2 + p2.cashIsaContribution * 12 * years2 + p2.ssIsaContribution * 12 * years2 +
      0 + // intent/033: p2 is 50, at the LISA stop age, so no LISA contribution
      p2.otherSavings.reduce((s, a) => s + a.contribution * 12 * years2, 0);

  assert.strictEqual(breakdown.contributions, expectedContributions);

  // Negative check: using the uncapped rate, or using bothYear (15 years)
  // for both people instead of each person's own retirementAge, would both
  // produce a different (wrong) total.
  const wrongUncapped = expectedContributions + (uncappedPensionMonthly1 - pensionMonthly1) * 12 * years1;
  assert.notStrictEqual(breakdown.contributions, wrongUncapped);

  const bothYearYears = bothYear - p1.currentAge; // 15 — wrong if applied to p1
  const wrongYears =
    pensionMonthly1 * 12 * bothYearYears + p1.cashIsaContribution * 12 * bothYearYears + p1.ssIsaContribution * 12 * bothYearYears +
      p1.lisaContribution * 1.25 * 12 * bothYearYears +
    pensionMonthly2 * 12 * years2 + p2.cashIsaContribution * 12 * years2 + p2.ssIsaContribution * 12 * years2 +
      p2.lisaContribution * 1.25 * 12 * years2 + p2.otherSavings.reduce((s, a) => s + a.contribution * 12 * years2, 0);
  assert.notStrictEqual(breakdown.contributions, wrongYears, 'expected p1\'s contribution years to stop at retirementAge, not bothYear');
});

// ---- spec/018-uk-income-tax.md §14: income tax helpers ----

// Pure-helper cases (no projectJoint() run). Expected tax at 2026 thresholds
// from spec/018 §2's prototype table, exact to the penny.
// Covers: band boundaries at, £1 below and £1 above the Personal Allowance,
// the higher-rate threshold and the additional-rate threshold.
const SCENARIO_TAX_BAND_TABLE = [
  [0, 0],
  [12570, 0],
  [12571, 0.20],
  [50269, 7539.80],
  [50270, 7540.00],
  [50271, 7540.40],
  [100000, 27432.00],
  [100002, 27433.20],
  [110000, 33432.00],
  [125139, 42515.40],
  [125140, 42516.00],
  [125141, 42516.45],
  [150000, 53703.00]
];
const closeTo = (actual, expected, msg) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, `${msg || ''} expected ${expected}, got ${actual}`);

check('Income tax is correct at, just below and just above every band boundary (2026/27 thresholds)', () => {
  const th = taxThresholdsFor(2026, 3);
  for (const [income, expected] of SCENARIO_TAX_BAND_TABLE) {
    closeTo(incomeTaxFor(income, th), expected, `income ${income}:`);
  }
});

// Covers: the £100k Personal Allowance taper — a 60% effective marginal
// rate between £100,000 and £125,140, with the allowance reaching zero
// exactly at £125,140.
check('The £100k taper gives a 60% effective marginal rate and removes the allowance at £125,140', () => {
  const th = taxThresholdsFor(2026, 3);
  closeTo(incomeTaxFor(100002, th) - incomeTaxFor(100000, th), 1.20, '+£2 above £100k:');
  // At £125,140 the allowance is zero, so the whole income is taxable:
  // 37,700 x 20% + (125,140 - 37,700) x 40% = 7,540 + 34,976 = 42,516.
  closeTo(incomeTaxFor(125140, th), 37700 * 0.20 + (125140 - 37700) * 0.40, 'allowance fully tapered:');
  closeTo(incomeTaxFor(150000, th), 53703, '£150,000:');
});

// Covers: the freeze-then-uprate threshold path (spec/018 R1, R3) —
// frozen through row year 2030 (tax year 2030/31), uprated by the
// inflation input from 2031, never moving at 0% inflation, and the four
// thresholds moving together so taper + 2 x PA === ART in every year.
check('Tax thresholds are frozen through 2030, then uprated by inflation from 2031', () => {
  for (let year = 2026; year <= 2030; year++) {
    assert.strictEqual(taxThresholdsFor(year, 3).personalAllowance, 12570, `year ${year}`);
  }
  closeTo(taxThresholdsFor(2031, 3).personalAllowance, 12570 * 1.03, '2031 at 3%:');
  closeTo(taxThresholdsFor(2035, 2).personalAllowance, 12570 * Math.pow(1.02, 5), '2035 at 2%:');
  const flat = taxThresholdsFor(2060, 0);
  assert.strictEqual(flat.personalAllowance, 12570);
  assert.strictEqual(flat.higherRateThreshold, 50270);
  assert.strictEqual(flat.additionalRateThreshold, 125140);
  assert.strictEqual(flat.taperThreshold, 100000);
  const th2040 = taxThresholdsFor(2040, 3);
  closeTo(th2040.taperThreshold + 2 * th2040.personalAllowance, th2040.additionalRateThreshold, 'taper/ART identity in 2040:');
  assert.strictEqual(UK_REFERENCE.incomeTax.freezeLastYear, 2030);
});

// Shared fixture for the projectJoint() tax cases below (spec/018 §14): an
// individual already retired at y=0, no growth, no contributions, zero
// inflation, no State Pension unless a case overrides it — so every row's
// figures are exact and easy to derive by hand.
const TAX_PERSON = (overrides) => person({
  currentAge: 66,
  retirementAge: 66,
  lifeExpectancy: 95,
  statePensionAge: 99,
  statePensionAmount: 0,
  cashIsaBalance: 0,
  cashIsaContribution: 0,
  cashIsaGrowth: 0,
  ssIsaBalance: 0,
  ssIsaContribution: 0,
  ssIsaGrowth: 0,
  lisaBalance: 0,
  lisaContribution: 0,
  lisaGrowth: 0,
  otherSavings: [],
  pensionPot: 0,
  pensionContribution: 0,
  employerContribution: 0,
  pensionGrowth: 0,
  takeLumpSum: false,
  inheritanceAmount: 0,
  inheritanceAge: 999,
  ...overrides
});
const taxScenario = (household, p1, p2) => ({
  inflationRate: 0,
  withdrawalRate: 4,
  annualExpenses: 0,
  healthcareCosts: 0,
  mortgagePayment: 0,
  mortgageYears: 0,
  person1: TAX_PERSON(p1),
  person2: p2 ? TAX_PERSON(p2) : null,
  ...household
});
const planEndOf = (args) => Math.max(...[args.person1, args.person2].filter(Boolean)
  .map((p) => CURRENT_YEAR + (p.lifeExpectancy - p.currentAge)));
const firstRetOf = (args) => Math.min(...[args.person1, args.person2].filter(Boolean)
  .map((p) => CURRENT_YEAR + (p.retirementAge - p.currentAge)));

// Covers: per-person allowances in joint mode — two £20,000 incomes are
// each taxed against their own Personal Allowance (£1,486 each), not as one
// £40,000 income (£5,486).
const SCENARIO_TAX_COUPLE_ALLOWANCES = taxScenario({}, { pensionPot: 500000 }, { pensionPot: 500000 });
const SCENARIO_TAX_SINGLE_SAME_HOUSEHOLD = taxScenario({}, { pensionPot: 1000000 });

check('Income tax uses each person\'s own Personal Allowance in joint mode', () => {
  const couple = projectJoint(SCENARIO_TAX_COUPLE_ALLOWANCES);
  assert.strictEqual(couple[0].pensionWithdrawal, 40000);
  assert.strictEqual(couple[0].p1Tax, 1486);
  assert.strictEqual(couple[0].p2Tax, 1486);
  assert.strictEqual(couple[0].incomeTax, 2972);
  const single = projectJoint(SCENARIO_TAX_SINGLE_SAME_HOUSEHOLD);
  assert.strictEqual(single[0].pensionWithdrawal, 40000);
  assert.strictEqual(single[0].incomeTax, 5486);
});

// Covers: the Lump Sum Allowance cap (intent/018 decision 12) — tax-free
// cash is min(25%, £268,275), the excess stays in the pension, and the
// initial 4%-rule withdrawal is taken from the larger remaining pot.
const SCENARIO_TAX_LSA_OVER = taxScenario({}, { pensionPot: 2000000, takeLumpSum: true });
const SCENARIO_TAX_LSA_EXACT = taxScenario({}, { pensionPot: 1073100, takeLumpSum: true });
const SCENARIO_TAX_LSA_UNDER = taxScenario({}, { pensionPot: 1000000, takeLumpSum: true });
const SCENARIO_TAX_LSA_COUPLE = taxScenario({},
  { pensionPot: 2000000, takeLumpSum: true },
  { pensionPot: 1000000, takeLumpSum: true });

check('The tax-free lump sum is capped at the Lump Sum Allowance, with the excess left in the pension', () => {
  const over = projectJoint(SCENARIO_TAX_LSA_OVER);
  assert.strictEqual(over[0].p1LumpSum, 268275);
  assert.strictEqual(over[0].p1LumpSumExcess, 231725);
  assert.strictEqual(over[0].p1Pension, 1731725);
  // Plus that year's surplus income, reinvested up to the £20,000 ISA allowance (intent 067).
  assert.strictEqual(over[0].p1SsIsa, 268275 + Math.min(20000, over[0].surplusReinvested || 0));
  assert.strictEqual(over[0].pensionWithdrawal, 69269);
  assert.strictEqual(over[0].p1Tax, 15140);
  // The lump sum is a one-off: zero in every later row.
  assert.ok(over.slice(1).every((r) => r.p1LumpSum === 0 && r.p1LumpSumExcess === 0));

  const exact = projectJoint(SCENARIO_TAX_LSA_EXACT);
  assert.strictEqual(exact[0].p1LumpSum, 268275);
  assert.strictEqual(exact[0].p1LumpSumExcess, 0);

  const under = projectJoint(SCENARIO_TAX_LSA_UNDER);
  assert.strictEqual(under[0].p1LumpSum, 250000);
  assert.strictEqual(under[0].p1Pension, 750000);
  assert.strictEqual(under[0].p1LumpSumExcess, 0);

  const couple = projectJoint(SCENARIO_TAX_LSA_COUPLE);
  assert.strictEqual(couple[0].p1LumpSum, 268275);
  assert.strictEqual(couple[0].p1LumpSumExcess, 231725);
  assert.strictEqual(couple[0].p2LumpSum, 250000);
  assert.strictEqual(couple[0].p2LumpSumExcess, 0);
});

// Covers: ISA, LISA and other-savings withdrawals are never taxed.
const SCENARIO_TAX_SAVINGS_ONLY = taxScenario({ annualExpenses: 50000 }, {
  ssIsaBalance: 500000,
  cashIsaBalance: 20000,
  otherSavings: [{ id: 'other-1', name: 'Savings', balance: 30000, contribution: 0, growth: 0 }]
});

check('ISA, LISA and other-savings withdrawals are never taxed', () => {
  const data = projectJoint(SCENARIO_TAX_SAVINGS_ONLY);
  assert.ok(data.every((r) => r.incomeTax === 0), 'expected no income tax in any row');
  // £550,000 of savings at £50,000/yr with no growth covers the full spend for 11 years.
  for (const r of data.slice(0, 11)) {
    assert.strictEqual(r.isaWithdrawal + r.otherSavingsWithdrawal, 50000, `year ${r.year}`);
  }
  assert.ok(projectJoint(SCENARIO_DRAW_ORDER).every((r) => r.incomeTax === 0));
});

// Covers: tax reduces net income and the larger gap is funded from savings
// (no gross-up of the 4%-rule draw), and changing the withdrawal rate
// changes the tax (intent/018 decisions 8-9).
const SCENARIO_TAX_WIDENS_SAVINGS_DRAW = taxScenario({ annualExpenses: 40000 }, { pensionPot: 1000000, ssIsaBalance: 100000 });
const SCENARIO_TAX_HIGHER_WITHDRAWAL_RATE = { ...SCENARIO_TAX_WIDENS_SAVINGS_DRAW, withdrawalRate: 5 };

check('Income tax widens the savings draw by exactly the tax when spending equals the gross pension draw', () => {
  const r = projectJoint(SCENARIO_TAX_WIDENS_SAVINGS_DRAW)[0];
  assert.strictEqual(r.pensionWithdrawal, 40000);
  assert.strictEqual(r.incomeTax, 5486);
  assert.strictEqual(r.isaWithdrawal, 5486);
  assert.strictEqual(r.netIncome, 34514);
});

check('Changing the withdrawal rate changes the income tax', () => {
  const r = projectJoint(SCENARIO_TAX_HIGHER_WITHDRAWAL_RATE)[0];
  assert.strictEqual(r.pensionWithdrawal, 50000);
  assert.strictEqual(r.incomeTax, 7486);
  assert.strictEqual(r.isaWithdrawal, 0);
});

// Covers: the State Pension is taxable income, and its interaction with the
// frozen-then-uprated Personal Allowance (2031 = first uprated year).
const SCENARIO_TAX_STATE_PENSION = taxScenario({ inflationRate: 3 }, {
  currentAge: 62,
  retirementAge: 62,
  statePensionAge: 67,
  statePensionAmount: 12548
});

check('The State Pension is taxed against the frozen-then-uprated Personal Allowance', () => {
  const data = projectJoint(SCENARIO_TAX_STATE_PENSION);
  const row2030 = data.find((r) => r.year === 2030);
  const row2031 = data.find((r) => r.year === 2031);
  assert.strictEqual(row2030.p1StatePension, 0);
  assert.strictEqual(row2030.p1Tax, 0);
  assert.strictEqual(row2031.p1StatePension, 14547);
  assert.strictEqual(row2031.p1TaxableIncome, 14547);
  assert.strictEqual(row2031.p1Tax, 320);
});

// Covers: lifetimeTaxTotals() sums tax from first retirement to planEnd, and
// its today's-money figure deflates each year's tax from its own year
// (spec/018 R6) — not the nominal total deflated once.
check('lifetimeTaxTotals() deflates each year\'s tax from its own year and sums them', () => {
  const data = projectJoint(BASELINE_INPUT);
  const firstRet = firstRetOf(BASELINE_INPUT);
  const planEnd = planEndOf(BASELINE_INPUT);
  assert.strictEqual(firstRet, 2056);
  assert.strictEqual(planEnd, 2086);
  const totals = lifetimeTaxTotals(data, firstRet, planEnd, 3);
  const window = data.filter((r) => r.year >= 2056 && r.year <= 2086);
  const nominal = window.reduce((s, r) => s + r.incomeTax, 0);
  const today = window.reduce((s, r) => s + deflate(r.incomeTax, r.year, 3), 0);
  assert.strictEqual(totals.nominal, nominal);
  closeTo(totals.today, today, 'today\'s-money total:');
  assert.ok(nominal > 0, 'expected the default plan to pay some income tax');
  assert.ok(Math.abs(totals.today - deflate(nominal, 2086, 3)) > 1,
    'today\'s-money total must not be the nominal total deflated once from planEnd');
});

// Covers: computeTaxNotes() — first-year facts per person, strict ">"
// boundaries, the taper zone strictly between £100k and the ART, the right
// personIndex in a couple, and rows after planEnd ignored (spec/018 R7).
const SCENARIO_TAX_NOTES_TAPER = taxScenario({}, { pensionPot: 2750000 });
const SCENARIO_TAX_NOTES_ADDITIONAL = taxScenario({}, { pensionPot: 3750000 });
const SCENARIO_TAX_NOTES_AT_HIGHER_THRESHOLD = taxScenario({}, { pensionPot: 1256750 });
const SCENARIO_TAX_NOTES_COUPLE = taxScenario({}, { pensionPot: 500000 }, { pensionPot: 3750000 });
const notesFor = (args, planEnd) => computeTaxNotes(
  projectJoint(args),
  [args.person1, args.person2].filter(Boolean),
  args.inflationRate,
  planEnd === undefined ? planEndOf(args) : planEnd
);
const typesOf = (notes, personIndex) => notes.filter((n) => n.personIndex === personIndex).map((n) => n.type);

check('computeTaxNotes() reports each fact once, in its first year, with strict boundaries', () => {
  const lsa = notesFor(SCENARIO_TAX_LSA_OVER);
  assert.deepStrictEqual(typesOf(lsa, 0), ['higherRate', 'lumpSumCapped']);
  assert.ok(lsa.every((n) => n.year === 2026));
  const capped = lsa.find((n) => n.type === 'lumpSumCapped');
  assert.strictEqual(capped.amount, 268275);
  assert.strictEqual(capped.excess, 231725);

  const taper = notesFor(SCENARIO_TAX_NOTES_TAPER);
  assert.deepStrictEqual(typesOf(taper, 0), ['higherRate', 'taper']);
  assert.strictEqual(taper.find((n) => n.type === 'taper').amount, 110000);

  const additional = notesFor(SCENARIO_TAX_NOTES_ADDITIONAL);
  assert.deepStrictEqual(typesOf(additional, 0), ['higherRate', 'additionalRate']);

  const atThreshold = projectJoint(SCENARIO_TAX_NOTES_AT_HIGHER_THRESHOLD);
  assert.strictEqual(atThreshold[0].p1TaxableIncome, 50270);
  assert.deepStrictEqual(notesFor(SCENARIO_TAX_NOTES_AT_HIGHER_THRESHOLD), []);

  const sp = notesFor(SCENARIO_TAX_STATE_PENSION);
  assert.deepStrictEqual(sp.map((n) => [n.type, n.year, n.amount]), [['statePensionOverAllowance', 2031, 14547]]);
  closeTo(sp[0].threshold, 12570 * 1.03, 'uprated allowance:');
  // Rows after planEnd are ignored.
  assert.deepStrictEqual(notesFor(SCENARIO_TAX_STATE_PENSION, 2030), []);

  const couple = notesFor(SCENARIO_TAX_NOTES_COUPLE);
  assert.deepStrictEqual(typesOf(couple, 0), []);
  assert.deepStrictEqual(typesOf(couple, 1), ['higherRate', 'additionalRate']);
});

// ---- Defined Benefit (DB) pension — intent/025 ----
// All on the TAX_PERSON fixture: already retired at 66, zero inflation and
// growth unless overridden, so every figure is exact by hand.

check('DB pension is taxed per person alongside State Pension and drawdown, sharing that person\'s own allowance and bands', () => {
  // £20,000 draw (4% of £500k) + £10,000 State Pension + £15,000 DB = £45,000
  // → (45,000 − 12,570) × 20% = £6,486.
  const basic = projectJoint(taxScenario({}, {
    pensionPot: 500000, statePensionAge: 66, statePensionAmount: 10000,
    dbPensionAmount: 15000, dbPensionStartAge: 66
  }));
  assert.strictEqual(basic[0].pensionWithdrawal, 20000);
  assert.strictEqual(basic[0].p1DbPension, 15000);
  assert.strictEqual(basic[0].dbPension, 15000);
  assert.strictEqual(basic[0].p1TaxableIncome, 45000);
  assert.strictEqual(basic[0].p1Tax, 6486);
  assert.strictEqual(basic[0].netIncome, 20000 + 10000 + 15000 - 6486);
  // £40,000 DB + £20,000 draw = £60,000 → crosses the higher-rate threshold:
  // 37,700 × 20% + (60,000 − 50,270) × 40% = 7,540 + 3,892 = £11,432.
  const higher = projectJoint(taxScenario({}, {
    pensionPot: 500000, dbPensionAmount: 40000, dbPensionStartAge: 66
  }));
  assert.strictEqual(higher[0].p1Tax, 11432);
  // Joint mode: a DB pension is taxed against its owner's allowance only —
  // p1's £20,000 DB costs £1,486, p2 (no taxable income) pays nothing.
  const couple = projectJoint(taxScenario({}, { dbPensionAmount: 20000, dbPensionStartAge: 66 }, {}));
  assert.strictEqual(couple[0].p1DbPension, 20000);
  assert.strictEqual(couple[0].p2DbPension, 0);
  assert.strictEqual(couple[0].p1Tax, 1486);
  assert.strictEqual(couple[0].p2Tax, 0);
  assert.strictEqual(couple[0].incomeTax, 1486);
});

check('DB pension starts at its own start age and is uprated from today by the household inflation rate, like State Pension', () => {
  const data = projectJoint(taxScenario({ inflationRate: 3 }, {
    statePensionAge: 68, statePensionAmount: 10000,
    dbPensionAmount: 10000, dbPensionStartAge: 68
  }));
  assert.strictEqual(data[0].p1DbPension, 0);
  assert.strictEqual(data[1].p1DbPension, 0);
  assert.strictEqual(data[2].p1DbPension, Math.round(10000 * 1.03 * 1.03));
  data.forEach((r) => assert.strictEqual(r.p1DbPension, r.p1StatePension, `${r.year}`));
});

check('DB and State Pension are pooled as guaranteed income that funds spending ahead of the savings tiers', () => {
  // £30,000 spending, £10,000 State Pension + £20,000 DB, no pension pot:
  // tax = (30,000 − 12,570) × 20% = £3,486, so only £3,486 comes from savings.
  const base = { annualExpenses: 30000 };
  const p = (sp, db) => ({
    statePensionAge: 66, statePensionAmount: sp, dbPensionAmount: db, dbPensionStartAge: 66,
    cashIsaBalance: 50000, ssIsaBalance: 100000
  });
  const withDb = projectJoint(taxScenario(base, p(10000, 20000)));
  assert.strictEqual(withDb[0].incomeTax, 3486);
  assert.strictEqual(withDb[0].isaWithdrawal, 3486);
  // Without the DB pension the whole £20,000 shortfall hits savings.
  const noDb = projectJoint(taxScenario(base, p(10000, 0)));
  assert.strictEqual(noDb[0].isaWithdrawal, 20000);
  // Pooled: swapping the amounts between State Pension and DB changes nothing
  // about funding or tax — there's no ordering preference between them.
  const swapped = projectJoint(taxScenario(base, p(20000, 10000)));
  for (const k of ['incomeTax', 'isaWithdrawal', 'otherSavingsWithdrawal', 'netIncome', 'p1CashIsa', 'p1SsIsa']) {
    assert.strictEqual(swapped[0][k], withDb[0][k], k);
    assert.strictEqual(swapped[3][k], withDb[3][k], `${k} (year 3)`);
  }
  // Guaranteed income covering all spending: no savings draw at all, and the
  // 4%-rule pension drawdown is unchanged by the DB pension (still fixed).
  const covered = projectJoint(taxScenario({ annualExpenses: 20000 }, {
    pensionPot: 100000, dbPensionAmount: 40000, dbPensionStartAge: 66, ssIsaBalance: 100000
  }));
  assert.strictEqual(covered[0].isaWithdrawal, 0);
  assert.strictEqual(covered[0].otherSavingsWithdrawal, 0);
  assert.strictEqual(covered[0].pensionWithdrawal, 4000);
});

check('A plan with no DB fields at all (saved before DB support) projects identically to one with a £0 DB pension', () => {
  const absent = projectJoint(SCENARIO_A);
  const zero = projectJoint({ ...SCENARIO_A, person1: { ...SCENARIO_A.person1, dbPensionName: 'Old job', dbPensionAmount: 0, dbPensionStartAge: 60 } });
  assert.deepStrictEqual(zero, absent);
  assert.deepStrictEqual(dbPensionOf({}), { name: '', amount: 0, startAge: 65 });
});

check('DB pension gap warning triggers only when retirement comes before a non-zero DB pension starts', () => {
  const p = (o) => ({ retirementAge: 60, dbPensionAmount: 8000, dbPensionStartAge: 65, ...o });
  assert.strictEqual(dbPensionGapYears(p({})), 5);
  assert.strictEqual(dbPensionGapYears(p({ dbPensionStartAge: 61 })), 1);
  assert.strictEqual(dbPensionGapYears(p({ dbPensionStartAge: 60 })), 0);   // starts at retirement
  assert.strictEqual(dbPensionGapYears(p({ dbPensionStartAge: 55 })), 0);   // starts before retirement
  assert.strictEqual(dbPensionGapYears(p({ dbPensionAmount: 0 })), 0);      // no DB pension
  assert.strictEqual(dbPensionGapYears({ retirementAge: 60 }), 0);          // fields absent (old save)
});

// Row keys added by intent/025 (DB pension). BASELINE_INPUT has no DB
// pension (and, like a plan saved before 025, no DB fields at all), so these
// must be zero in every row; everything else must match the pre-025 fixture
// exactly, which is left untouched rather than regenerated.
const DB_ROW_KEYS = ['dbPension', 'p1DbPension', 'p2DbPension'];

check('Individual-mode results are byte-for-byte identical to a known-good baseline', () => {
  const withDbKeys = projectJoint(BASELINE_INPUT);
  withDbKeys.forEach((r) => DB_ROW_KEYS.forEach((k) => assert.strictEqual(r[k], 0, `${r.year} ${k}`)));
  const result = withDbKeys.map((r) => {
    const copy = { ...r };
    DB_ROW_KEYS.forEach((k) => delete copy[k]);
    return copy;
  });
  if (UPDATE_BASELINE) {
    fs.mkdirSync(path.dirname(BASELINE_PATH), { recursive: true });
    fs.writeFileSync(BASELINE_PATH, JSON.stringify(result, null, 2) + '\n');
    console.log(`  (wrote ${result.length} rows to ${path.relative(__dirname, BASELINE_PATH)})`);
    return;
  }
  const expected = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));
  assert.deepStrictEqual(result, expected);
});

// intent/029: wider Life Expectancy scale (75-110, dynamic floor, UK-average default)
check('UK_REFERENCE carries a sourced UK-average default life expectancy (ONS mean of 79.1 and 83.0, rounded)', () => {
  const le = UK_REFERENCE.lifeExpectancy;
  assert.strictEqual(le.defaultAge, Math.round((le.male + le.female) / 2));
  assert.strictEqual(le.defaultAge, 81);
  assert.ok(/^https:\/\/www\.ons\.gov\.uk\//.test(le.source));
});
check('Life Expectancy slider is 75-110 with a floor of max(75, retirement age + 1); default from UK_REFERENCE', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  assert.match(html, /const LIFE_EXPECTANCY_MIN = 75;/);
  assert.match(html, /const LIFE_EXPECTANCY_MAX = 110;/);
  assert.match(html, /const lifeExpectancyFloor = p => Math\.max\(LIFE_EXPECTANCY_MIN, p\.retirementAge \+ 1\);/);
  assert.match(html, /lifeExpectancy: UK_REFERENCE\.lifeExpectancy\.defaultAge,/);
  assert.match(html, /min: lifeExpectancyFloor\(person\),\s*max: LIFE_EXPECTANCY_MAX,/);
});
check('projectJoint runs to life expectancy 110 and ends the plan in the right year', () => {
  const args = taxScenario({}, { currentAge: 35, retirementAge: 65, lifeExpectancy: 110, pensionPot: 500000 });
  const rows = projectJoint(args);
  assert.strictEqual(rows[rows.length - 1].year, planEndOf(args));
  assert.strictEqual(rows.length, 110 - 35 + 1);
  assert.strictEqual(projectJoint(taxScenario({}, { currentAge: 35, retirementAge: 65, lifeExpectancy: 100, pensionPot: 500000 })).length, 100 - 35 + 1);
});
check('projectJoint handles the minimum life expectancy of 75 with retirement at 74', () => {
  const args = taxScenario({}, { currentAge: 60, retirementAge: 74, lifeExpectancy: 75, pensionPot: 500000 });
  const rows = projectJoint(args);
  // The projection still runs to age 100 (unchanged for life expectancy <= 100).
  assert.strictEqual(rows.length, 100 - 60 + 1);
  assert.ok(rows.some((r) => r.year === planEndOf(args)));
});

// intent/031: number-box formatting and parsing. Pure functions, no DOM.
check('formatNumber groups thousands and leaves small values, decimals and negatives alone', () => {
  assert.strictEqual(formatNumber(0), '0');
  assert.strictEqual(formatNumber(999), '999');
  assert.strictEqual(formatNumber(1000), '1,000');
  assert.strictEqual(formatNumber(250000), '250,000');
  assert.strictEqual(formatNumber(1234567), '1,234,567');
  assert.strictEqual(formatNumber(1234567.89), '1,234,567.89');
  assert.strictEqual(formatNumber(5.5), '5.5');
  assert.strictEqual(formatNumber(-12345), '-12,345');
});
check('parseNumberInput strips pasted symbols and separators', () => {
  assert.strictEqual(parseNumberInput('£1,200', 0, 0, 1e9), 1200);
  assert.strictEqual(parseNumberInput('1,234,567.89', 0, 0, 1e9), 1234567.89);
  assert.strictEqual(parseNumberInput('6%', 5, 0, 20), 6);
  assert.strictEqual(parseNumberInput(' 42 ', 0, 0, 100), 42);
});
check('parseNumberInput clamps to min and max', () => {
  assert.strictEqual(parseNumberInput('500', 60, 50, 75), 75);
  assert.strictEqual(parseNumberInput('10', 60, 50, 75), 50);
});
check('parseNumberInput restores the previous value for blank or non-numeric input', () => {
  assert.strictEqual(parseNumberInput('', 60, 50, 75), 60);
  assert.strictEqual(parseNumberInput('abc', 60, 50, 75), 60);
  assert.strictEqual(parseNumberInput('.', 60, 50, 75), 60);
});
check('formatNumber and parseNumberInput round-trip', () => {
  for (const n of [0, 25, 1000, 12548, 250000, 1234567.5]) {
    assert.strictEqual(parseNumberInput(formatNumber(n), -1, 0, 1e9), n);
  }
});

// intent 061: the clamp hint says why a typed value didn't stick.
check('describeClamp explains clamping and blanks, and is silent when the value is used', () => {
  const d = batch.describeClamp;
  assert.strictEqual(d('500', 60, 50, 75), "The highest is 75, so it's set to 75.");
  assert.strictEqual(d('10', 60, 50, 75), "The lowest is 50, so it's set to 50.");
  assert.strictEqual(d('', 250000, 0, 1e6, '£'), "Left blank, so it's kept at £250,000.");
  assert.strictEqual(d('abc', 6, 0, 20, '', '%'), "Not a number, so it's kept at 6%.");
  assert.strictEqual(d('£1,200', 0, 0, 5000, '£'), '');
  assert.strictEqual(d('-3', 0, -5, 5), '');
});

// intent/033: ISA and LISA hard caps.
const isaP = (o) => ({ cashIsaContribution: 0, ssIsaContribution: 0, lisaContribution: 0, ...o });
check('Contributions within the ISA and LISA limits are applied unchanged', () => {
  const c = isaContributionsFor(isaP({ cashIsaContribution: 500, ssIsaContribution: 800, lisaContribution: 300 }), 30);
  assert.deepStrictEqual(c, { cash: 500, ss: 800, lisa: 300 });
});
check('LISA is limited to its own £4,000/yr, before the combined allowance', () => {
  const c = isaContributionsFor(isaP({ lisaContribution: 1000 }), 30);
  assert.strictEqual(c.lisa, 4000 / 12);
});
check('Over the £20,000 combined allowance, the excess comes off S&S ISA first, then Cash ISA', () => {
  const a = isaContributionsFor(isaP({ cashIsaContribution: 1000, ssIsaContribution: 1000, lisaContribution: 300 }), 30);
  assert.strictEqual(a.lisa, 300);
  assert.strictEqual(a.cash, 1000);
  assert.ok(Math.abs(a.ss - (20000 / 12 - 300 - 1000)) < 1e-9);
  const b = isaContributionsFor(isaP({ cashIsaContribution: 1800, ssIsaContribution: 500, lisaContribution: 0 }), 30);
  assert.ok(Math.abs(b.cash - 20000 / 12) < 1e-9);
  assert.strictEqual(b.ss, 0);
});
check('LISA contributions stop at age 50; the freed allowance is not reassigned', () => {
  const p = isaP({ cashIsaContribution: 500, lisaContribution: 300 });
  assert.strictEqual(isaContributionsFor(p, 49).lisa, 300);
  assert.strictEqual(isaContributionsFor(p, 50).lisa, 0);
  assert.strictEqual(isaContributionsFor(p, 50).cash, 500);
});
check('The LISA bonus is added to the capped LISA figure only', () => {
  const s = { ...SCENARIO_G, person1: { ...SCENARIO_G.person1, lisaContribution: 1000, currentAge: 30 } };
  const data = projectJoint(s);
  const m = Math.pow(1 + 0.05, 1 / 12) - 1;
  const capped = 4000 / 12;
  const expected = Math.round(4000 * Math.pow(1 + m, 12) + capped * 1.25 * ((Math.pow(1 + m, 12) - 1) / m));
  assert.strictEqual(data[1].p1Lisa, expected);
});
check('LISA contributions stop growing the balance once the person reaches 50', () => {
  const s = { ...SCENARIO_G, person1: { ...SCENARIO_G.person1, currentAge: 49, lisaBalance: 0, lisaGrowth: 0 } };
  const data = projectJoint(s);
  assert.strictEqual(Math.round(data[1].p1Lisa), Math.round(300 * 1.25 * 12));
  assert.strictEqual(data[2].p1Lisa, data[1].p1Lisa);
});
check('isaContributionMax leaves each box the shared allowance not used by the others', () => {
  const p = isaP({ cashIsaContribution: 500, ssIsaContribution: 800, lisaContribution: 200 });
  assert.strictEqual(isaContributionMax(p, 'cashIsaContribution'), Math.floor((20000 / 12 - 1000) * 100) / 100);
  assert.strictEqual(isaContributionMax(p, 'lisaContribution'), Math.floor(Math.min(20000 / 12 - 1300, 4000 / 12) * 100) / 100);
  assert.strictEqual(isaContributionMax(isaP({ ssIsaContribution: 1666 }), 'cashIsaContribution'), 0.66);
  assert.strictEqual(isaContributionMax(isaP({ ssIsaContribution: 5000 }), 'cashIsaContribution'), 0);
});


// ---------------------------------------------------------------------------
// 034 batch: intents 037-053. Every new engine input is opt-in; the
// regression baseline above already proves that absent inputs change nothing.
// ---------------------------------------------------------------------------
const B = () => batch;
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const couple = (p1, p2, hh = {}) => ({
  inflationRate: 3, withdrawalRate: 4, annualExpenses: 40000, healthcareCosts: 0,
  mortgagePayment: 0, mortgageYears: 0, ...hh,
  person1: person({ name: 'A', currentAge: 50, retirementAge: 55, lifeExpectancy: 90, ...p1 }),
  person2: p2 === null ? null : person({ name: 'B', currentAge: 50, retirementAge: 60, lifeExpectancy: 90, ...p2 })
});

// intent 038: mortgage balance with interest.
check('mortgageBalance: 0% is payment x months; otherwise the annuity present value', () => {
  near(B().mortgageBalance(1000, 120, 0), 120000);
  const i = 0.045 / 12;
  near(B().mortgageBalance(1000, 120, 4.5), 1000 * (1 - Math.pow(1 + i, -120)) / i);
  assert.strictEqual(B().mortgageBalance(1000, 0, 4.5), 0);
  assert.strictEqual(B().mortgageBalance(0, 120, 4.5), 0);
});
check('Mortgage interest changes only the balance shown, not the payments or the payoff year', () => {
  const base = couple({}, null, { mortgagePayment: 1200, mortgageYears: 15 });
  const flat = projectJoint(base);
  const withRate = projectJoint({ ...base, mortgageRate: 4.5 });
  assert.strictEqual(withRate[0].mortgage, -Math.round(B().mortgageBalance(1200, 180, 4.5)));
  assert.ok(withRate[0].mortgage > flat[0].mortgage); // less owed (negative number closer to 0)
  flat.forEach((r, k) => {
    assert.strictEqual(withRate[k].targetExpenses, r.targetExpenses);
    assert.strictEqual(withRate[k].mortgage === 0, r.mortgage === 0);
  });
});

// intent 039: still-working partner's take-home pay.
check('Take-home pay counts only while that person works after someone else has retired', () => {
  const args = couple({}, { takeHomePay: 20000 });
  const rows = projectJoint(args);
  rows.forEach((r) => {
    const someoneRetired = r.person1Age >= 55;
    const p2Working = r.person2Age < 60;
    const expected = someoneRetired && p2Working ? Math.round(20000 * Math.pow(1.03, r.year - CURRENT_YEAR)) : 0;
    assert.strictEqual(r.workIncome || 0, expected, `year ${r.year}`);
  });
});
check('Take-home pay reduces the savings draw by the same amount when savings fill the gap', () => {
  const without = projectJoint(couple({ ssIsaBalance: 500000 }, {}));
  const withPay = projectJoint(couple({ ssIsaBalance: 500000 }, { takeHomePay: 10000 }));
  const y = without.findIndex((r) => r.person1Age === 56);
  const drop = (without[y].isaWithdrawal + without[y].otherSavingsWithdrawal) - (withPay[y].isaWithdrawal + withPay[y].otherSavingsWithdrawal);
  assert.ok(Math.abs(drop - withPay[y].workIncome) <= 1, `${drop} vs ${withPay[y].workIncome}`);
  assert.strictEqual(withPay[y].incomeTax, without[y].incomeTax); // net pay isn't taxed
});
check('Take-home pay has no effect in individual mode', () => {
  const a = projectJoint(couple({}, null));
  const b = projectJoint(couple({ takeHomePay: 30000 }, null));
  assert.deepStrictEqual(a, b);
});

// intent 049: spending phases and one-off costs.
check('spendingPhaseFactor adds overlapping phases and never goes below zero', () => {
  const phases = [{ fromAge: 60, toAge: 75, changePct: 15 }, { fromAge: 70, toAge: 80, changePct: -20 }];
  assert.strictEqual(B().spendingPhaseFactor(phases, 59), 1);
  near(B().spendingPhaseFactor(phases, 65), 1.15);
  near(B().spendingPhaseFactor(phases, 72), 0.95);
  near(B().spendingPhaseFactor(phases, 80), 0.8);
  assert.strictEqual(B().spendingPhaseFactor([{ fromAge: 60, toAge: 90, changePct: -150 }], 70), 0);
});
check('Spending phases scale annual expenses only; one-off costs land in their year, inflated', () => {
  const base = couple({}, null, { healthcareCosts: 2000 });
  const plain = projectJoint(base);
  const phased = projectJoint({ ...base, spendingPhases: [{ fromAge: 60, toAge: 64, changePct: 50 }], oneOffCosts: [{ age: 70, amount: 10000 }, { age: 52, amount: 99999 }] });
  plain.forEach((r, k) => {
    const age = r.person1Age;
    const infl = Math.pow(1.03, r.year - CURRENT_YEAR);
    let extra = 0;
    if (age >= 55 && age >= 60 && age <= 64) extra += 40000 * 0.5 * infl;
    if (age === 70) extra += 10000 * infl;
    assert.ok(Math.abs(phased[k].targetExpenses - r.targetExpenses - extra) <= 1, `age ${age}`);
  });
  assert.ok(!phased.some((r) => r.person1Age === 52 && r.oneOffSpending)); // before retirement: ignored
});

// intent 052: property and downsizing.
check('Downsizing releases sale - costs - new home - mortgage owed into Person 1\'s savings, and stops the mortgage', () => {
  const property = { homeValue: 400000, growth: 3, downsize: true, downsizeAge: 60, newHomePct: 60, costsPct: 5 };
  const args = couple({}, null, { mortgagePayment: 800, mortgageYears: 15, mortgageRate: 4, property });
  const rows = projectJoint(args);
  const k = rows.findIndex((r) => r.person1Age === 60);
  const sale = 400000 * Math.pow(1.03, k);
  const owed = B().mortgageBalance(800, (15 - k) * 12, 4);
  const expected = sale - sale * 0.05 - sale * 0.6 - owed;
  assert.strictEqual(rows[k].downsizeRelease, Math.round(expected));
  assert.strictEqual(rows[k].mortgage, 0);
  assert.ok(rows[k - 1].mortgage < 0);
  const withoutMove = projectJoint({ ...args, property: { ...property, downsize: false } });
  assert.ok(rows[k].p1OtherSavings - withoutMove[k].p1OtherSavings >= Math.round(expected) - 1);
  assert.strictEqual(rows[k].homeValue, Math.round(sale * 0.6));
});
check('A move that would not cover the new home and costs is skipped', () => {
  const property = { homeValue: 100000, growth: 0, downsize: true, downsizeAge: 60, newHomePct: 100, costsPct: 5 };
  const rows = projectJoint(couple({}, null, { property }));
  assert.ok(rows.some((r) => r.downsizeSkipped));
  assert.ok(!rows.some((r) => r.downsizeRelease));
  assert.strictEqual(rows[rows.length - 1].homeValue, 100000);
});

// intent 053: multiple DB pensions and indexation.
check('dbIndexFactor: inflation, none, fixed, capped CPI and RPI', () => {
  const s = (indexation, indexRate) => ({ indexation, indexRate });
  near(B().dbIndexFactor(s('inflation'), 10, 3), Math.pow(1.03, 10));
  assert.strictEqual(B().dbIndexFactor(s('none'), 10, 3), 1);
  near(B().dbIndexFactor(s('fixed', 5), 10, 3), Math.pow(1.05, 10));
  near(B().dbIndexFactor(s('cpiCapped', 2.5), 10, 3), Math.pow(1.025, 10));
  near(B().dbIndexFactor(s('cpiCapped', 5), 10, 3), Math.pow(1.03, 10));
  const wedgeYears = UK_REFERENCE.rpi.alignedFromYear - CURRENT_YEAR;
  near(B().dbIndexFactor(s('rpi'), 10, 3), Math.pow(1.04, wedgeYears) * Math.pow(1.03, 10 - wedgeYears));
  near(B().dbIndexFactor(s('rpi'), 2, 3), Math.pow(1.04, 2));
});
check('Extra DB schemes add to their owner\'s DB income and tax; planForMode strips them in Simple mode', () => {
  const p1 = { dbPensionAmount: 6000, dbPensionStartAge: 60, dbPensions: [{ id: 'x', name: 'Two', amount: 4000, startAge: 65, indexation: 'none' }] };
  const args = couple(p1, null);
  const rows = projectJoint(args);
  const at = (age) => rows.find((r) => r.person1Age === age);
  assert.strictEqual(at(62).p1DbPension, Math.round(6000 * Math.pow(1.03, at(62).year - CURRENT_YEAR)));
  assert.strictEqual(at(66).p1DbPension, Math.round(6000 * Math.pow(1.03, at(66).year - CURRENT_YEAR) + 4000));
  const simple = B().planForMode(args, false);
  assert.strictEqual(simple.person1.dbPensions, undefined);
  const simpleRows = projectJoint(simple);
  assert.strictEqual(simpleRows.find((r) => r.person1Age === 66).p1DbPension, Math.round(6000 * Math.pow(1.03, at(66).year - CURRENT_YEAR)));
  assert.deepStrictEqual(B().planForMode(args, true), JSON.parse(JSON.stringify(args)));
});
check('A default-indexation DB scheme projects exactly as before 053', () => {
  const a = projectJoint(couple({ dbPensionAmount: 9000, dbPensionStartAge: 62 }, null));
  const b = projectJoint(couple({ dbPensionAmount: 9000, dbPensionStartAge: 62, dbPensionIndexation: 'inflation' }, null));
  assert.deepStrictEqual(a, b);
});

// intent 051: Monte Carlo.
check('Zero return shocks reproduce the deterministic projection exactly', () => {
  const args = couple({ cashIsaBalance: 5000, otherSavings: [{ id: 'o', name: 'o', balance: 1000, contribution: 50, growth: 2 }] }, {});
  const zero = projectJoint({ ...args, returnShocks: projectJoint(args).map(() => ({ growth: 0, cash: 0 })) });
  assert.deepStrictEqual(zero, projectJoint(args));
});
check('A positive growth shock raises the pension; a cash shock moves only cash-like accounts', () => {
  const args = couple({ cashIsaBalance: 10000 }, null);
  const base = projectJoint(args);
  const up = projectJoint({ ...args, returnShocks: [{ growth: 5, cash: 0 }] });
  assert.ok(up[1].p1Pension > base[1].p1Pension);
  assert.strictEqual(up[1].p1CashIsa, base[1].p1CashIsa);
  const cashUp = projectJoint({ ...args, returnShocks: [{ growth: 0, cash: 5 }] });
  assert.ok(cashUp[1].p1CashIsa > base[1].p1CashIsa);
  assert.strictEqual(cashUp[1].p1Pension, base[1].p1Pension);
});
check('runMonteCarlo is deterministic, and with no volatility matches the fixed-rate verdict', () => {
  const args = couple({}, null);
  const a = B().runMonteCarlo(args, { runs: 50 });
  const b = B().runMonteCarlo(args, { runs: 50 });
  assert.deepStrictEqual(a, b);
  assert.ok(a.successRate >= 0 && a.successRate <= 1);
  a.fan.forEach((r) => assert.ok(r.p10 <= r.p50 && r.p50 <= r.p90));
  const flat = B().runMonteCarlo(args, { runs: 5, growthVolatility: 0, cashVolatility: 0 });
  assert.strictEqual(flat.successRate, B().planSummary(args).succeeds ? 1 : 0);
});

// intent 037: household figures and the today's-money Living Standard.
check('livingStandardLevel compares a today\'s-money income with the bands', () => {
  const b = UK_REFERENCE.plsa.single;
  assert.strictEqual(B().livingStandardLevel(b.minimum - 1, false), 'Below Minimum');
  assert.strictEqual(B().livingStandardLevel(b.minimum, false), 'Minimum');
  assert.strictEqual(B().livingStandardLevel(b.moderate, false), 'Moderate');
  assert.strictEqual(B().livingStandardLevel(UK_REFERENCE.plsa.couple.comfortable, true), 'Comfortable');
});
check('householdAtRetirement: nominal State Pension, savings at the withdrawal rate, and components that add up', () => {
  const args = couple({ retirementAge: 68, statePensionAge: 67 }, null);
  const rows = projectJoint(args);
  const h = B().householdAtRetirement(args, rows);
  const retRow = rows.find((r) => r.person1Age === 68);
  assert.strictEqual(h.statePension, retRow.p1StatePension); // nominal, not the today's-money input
  assert.ok(h.statePension > 12548);
  assert.strictEqual(h.savingsIncome, Math.round((retRow.p1Isa + retRow.p1OtherSavings) * 0.04));
  assert.strictEqual(h.annualIncome, h.pensionIncome + h.savingsIncome + h.statePension + h.dbPension - h.incomeTax);
  const s = B().planSummary(args);
  near(s.annualIncomeToday, h.annualIncome / Math.pow(1.03, h.year - CURRENT_YEAR));
});

// intents 040, 041: What if? and What matters most.
check('applyWhatIf with no changes leaves the projection unchanged; retirement changes stay within limits', () => {
  const args = couple({}, {});
  assert.deepStrictEqual(projectJoint(B().applyWhatIf(args, {})), projectJoint(args));
  const later = B().applyWhatIf(args, { retireDelta: 30 });
  assert.strictEqual(later.person1.retirementAge, 75);
  const earlier = B().applyWhatIf(args, { retireDelta: -30 });
  assert.strictEqual(earlier.person1.retirementAge, 51);
  const more = B().applyWhatIf(args, { spendPct: 10, extraPension: 100, growthDelta: 1 });
  assert.strictEqual(more.annualExpenses, 44000);
  assert.strictEqual(more.person1.pensionContribution, args.person1.pensionContribution + 100);
  assert.strictEqual(more.person2.ssIsaGrowth, args.person2.ssIsaGrowth + 1);
});
check('sensitivityAnalysis returns all nine changes, sorted by the size of the change', () => {
  const rows = B().sensitivityAnalysis(couple({ pensionPot: 900000, ssIsaBalance: 200000 }, null));
  assert.strictEqual(rows.length, 9);
  for (let k = 1; k < rows.length; k++) assert.ok(Math.abs(rows[k - 1].endWealthTodayChange) >= Math.abs(rows[k].endWealthTodayChange));
  const less = rows.find((r) => r.key === 'spendLess');
  const more = rows.find((r) => r.key === 'spendMore');
  assert.ok(less.endWealthTodayChange > 0 && more.endWealthTodayChange < 0);
});
check('planToEngineArgs fills defaults for older plans and honours hasPartner', () => {
  const a = B().planToEngineArgs({ hasPartner: false, person1: person({}), person2: person({}) }, true);
  assert.strictEqual(a.person2, null);
  assert.strictEqual(a.mortgageRate, 4.5);
  assert.strictEqual(a.property, null);
  const b = B().planToEngineArgs({ hasPartner: true, person1: person({}), person2: person({}), spendingPhases: [{ fromAge: 60, toAge: 70, changePct: 10 }] }, false);
  assert.ok(b.person2);
  assert.strictEqual(b.spendingPhases, undefined);
});

// intent/026: the feedback form is pre-filled with APP_VERSION, which must
// track the sw.js cache version. Read both as text — neither is engine code.
check('APP_VERSION in index.html matches the sw.js CACHE version', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  const appVersion = (html.match(/const APP_VERSION = '([^']+)';/) || [])[1];
  const cacheVersion = (sw.match(/const CACHE = 'retirement-planner-([^']+)';/) || [])[1];
  assert.ok(appVersion, 'APP_VERSION not found in index.html');
  assert.ok(cacheVersion, 'CACHE not found in sw.js');
  assert.strictEqual(appVersion, cacheVersion);
});

// intent 060 (privacy review F5, F10): no third-party fonts or scripts, the
// self-hosted fonts are precached, and each page's CSP allows exactly the
// hosts the config files point at.
check('privacy: no Google Fonts, fonts precached, CSP lists the configured hosts', () => {
  const root = path.join(__dirname, '..');
  const read = f => fs.readFileSync(path.join(root, f), 'utf8');
  const sw = read('sw.js');
  const supabase = (read('account-config.js').match(/supabaseUrl:\s*'([^']*)'/) || [])[1];
  const worker = (read('feedback-config.js').match(/FEEDBACK_ENDPOINT = '([^']*)'/) || [])[1];
  ['fonts/fraunces-latin.woff2', 'fonts/inter-tight-latin.woff2', 'privacy.html', 'unsubscribe.html'].forEach(f => {
    assert.ok(fs.existsSync(path.join(root, f)), `${f} missing`);
    assert.ok(sw.includes(`'./${f}'`), `${f} not in sw.js ASSETS`);
  });
  ['index.html', 'feedback.html', 'privacy.html', 'unsubscribe.html'].forEach(f => {
    const html = read(f);
    assert.ok(!/fonts\.(googleapis|gstatic)\.com/.test(html), `${f} still loads Google Fonts`);
    const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1];
    assert.ok(csp, `${f} has no CSP`);
    assert.ok(/object-src 'none'/.test(csp) && /base-uri 'none'/.test(csp), `${f} CSP too loose`);
    const connect = (csp.match(/connect-src ([^;]+)/) || [])[1] || '';
    if ((f === 'index.html' || f === 'unsubscribe.html') && supabase) assert.ok(connect.includes(supabase.replace(/\/$/, '')), `${f} CSP misses the Supabase host`);
    if ((f === 'index.html' || f === 'feedback.html') && worker) assert.ok(connect.includes(worker.replace(/\/$/, '')), `${f} CSP misses the feedback Worker`);
  });
});

// intent 063: consent evidence is set by the database, not the browser,
// and the schema carries the invite gate, consent log and clean-up job.
check('accounts: the app sends the consent wording version, never a consent time', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  const schema = fs.readFileSync(path.join(root, 'tools', 'accounts', 'schema.sql'), 'utf8');
  assert.ok(!/marketing_consent_at:/.test(html), 'index.html still sends marketing_consent_at');
  assert.ok(/consent_text_version: CONSENT_TEXT_VERSION/.test(html), 'index.html does not send consent_text_version');
  ['before_auth_user_created', 'on_auth_user_confirmed', 'profiles_consent_stamp', 'profiles_consent_log',
    'profiles_suppress_on_delete', 'unsubscribe_by_token', 'private.marketing_list', 'private.inactive_accounts',
    'delete-unconfirmed-signups'].forEach(name => assert.ok(schema.includes(name), `schema.sql lacks ${name}`));
  ['delete-account', 'unsubscribe'].forEach(fn => assert.ok(fs.existsSync(path.join(root, 'tools', 'accounts', 'functions', fn, 'index.ts')), `${fn} function missing`));
});

// intent 064: minimum pension age, 55 now and 57 from 6 April 2028.
check('pensionAccessAge: 55 if the person turns 55 before 2028, otherwise 57', () => {
  const lastOn55 = 55 - (UK_REFERENCE.minimumPensionAge.raisedFromYear - CURRENT_YEAR) + 1; // youngest age today who turns 55 before 2028
  assert.strictEqual(B().pensionAccessAge({ currentAge: lastOn55 }), 55);
  assert.strictEqual(B().pensionAccessAge({ currentAge: lastOn55 - 1 }), 57); // turns 55 during 2028: conservative 57
  assert.strictEqual(B().pensionAccessAge({ currentAge: 35 }), 57);
  assert.strictEqual(B().pensionAccessAge({ currentAge: 60 }), 55);
  assert.strictEqual(B().pensionStartAge({ currentAge: 35, retirementAge: 52 }), 57);
  assert.strictEqual(B().pensionStartAge({ currentAge: 35, retirementAge: 60 }), 60);
});
check('Retiring before the minimum pension age: no lump sum or drawdown until 57, savings fund the gap', () => {
  const args = couple({ currentAge: 45, retirementAge: 52, pensionPot: 300000, ssIsaBalance: 300000 }, null);
  const rows = projectJoint(args);
  const at = age => rows.find(r => r.person1Age === age);
  for (let age = 52; age < 57; age++) {
    assert.strictEqual(at(age).pensionWithdrawal, 0, `drawdown at ${age}`);
    assert.strictEqual(at(age).p1LumpSum, 0, `lump sum at ${age}`);
    assert.ok(at(age).isaWithdrawal > 0, `savings draw at ${age}`);
    // No contributions after retiring: the pot only grows at the pension rate.
    assert.ok(Math.abs(at(age + 1).p1Pension + at(age + 1).p1LumpSum - at(age).p1Pension * 1.06) <= 2 || age + 1 === 57, `growth at ${age}`);
  }
  assert.ok(at(57).p1LumpSum > 0, 'lump sum at 57');
  assert.ok(at(57).pensionWithdrawal > 0, 'drawdown from 57');
  // The 4%-rule amount is fixed in the year the pension opens and uprated from there.
  near(at(58).pensionWithdrawal / at(57).pensionWithdrawal, 1.03, 0.001);
});
check('Retiring at or after the minimum pension age is unchanged: lump sum and drawdown start at retirement', () => {
  const rows = projectJoint(couple({ currentAge: 45, retirementAge: 60, pensionPot: 300000 }, null));
  const at = age => rows.find(r => r.person1Age === age);
  assert.strictEqual(at(59).pensionWithdrawal, 0);
  assert.ok(at(60).p1LumpSum > 0 && at(60).pensionWithdrawal > 0);
});
check('A DB pension cannot start before the minimum pension age', () => {
  const p = person({ currentAge: 40, dbPensionAmount: 10000, dbPensionStartAge: 55, dbPensions: [{ id: 'x', amount: 5000, startAge: 50 }] });
  assert.strictEqual(dbPensionOf(p).startAge, 57);
  assert.deepStrictEqual(B().dbPensionsOf(p).map(s => s.startAge), [57, 57]);
  assert.strictEqual(dbPensionOf(person({ currentAge: 54, dbPensionAmount: 10000, dbPensionStartAge: 55 })).startAge, 55);
});
check('householdAtRetirement counts no pension income before the minimum pension age', () => {
  const early = couple({ currentAge: 45, retirementAge: 52, pensionPot: 300000 }, null);
  assert.strictEqual(B().householdAtRetirement(early, projectJoint(early)).pensionIncome, 0);
  const later = couple({ currentAge: 45, retirementAge: 58, pensionPot: 300000 }, null);
  assert.ok(B().householdAtRetirement(later, projectJoint(later)).pensionIncome > 0);
});

// intent 065: spending that nothing pays for is recorded and counts as running out.
const solo065 = (o) => ({ inflationRate: 3, withdrawalRate: 4, annualExpenses: 35000, healthcareCosts: 0,
  mortgagePayment: 0, mortgageYears: 0, person1: person({ lifeExpectancy: 81, ...o }), person2: null });
const unpaidWithinPlan = (args) => {
  const end = CURRENT_YEAR + args.person1.lifeExpectancy - args.person1.currentAge;
  return projectJoint(args).filter(r => r.year <= end && (r.unfundedSpending || 0) > 1000);
};
check('065: the example defaults never leave spending unpaid and still succeed', () => {
  const args = solo065({});
  assert.strictEqual(unpaidWithinPlan(args).length, 0);
  assert.strictEqual(B().planSummary(args).succeeds, true);
});
check('065: once savings are empty the open pension pays more, and the amount after tax covers the gap', () => {
  const args = solo065({ currentAge: 45, retirementAge: 60, pensionPot: 200000 });
  const rows = projectJoint(args);
  const extra = rows.filter(r => r.extraPensionWithdrawal > 0);
  assert.ok(extra.length > 0, 'expected extra pension draws');
  extra.filter(r => !r.unfundedSpending).forEach(r => {
    const paid = r.statePension + r.dbPension + r.pensionWithdrawal - r.incomeTax + r.isaWithdrawal + r.otherSavingsWithdrawal;
    assert.ok(Math.abs(paid - r.targetExpenses) <= 3, `year ${r.year}: paid ${paid} vs spending ${r.targetExpenses}`);
  });
  // Before 065 this plan read "on track" with ~£134k left unpaid in 2053-62.
  // Now the pension pays it, nothing is unpaid within the plan, and the
  // money genuinely lasts past the plan end (it runs out in 2066).
  assert.strictEqual(unpaidWithinPlan(args).length, 0);
  const s = B().planSummary(args);
  assert.strictEqual(s.succeeds, true);
  assert.ok(s.depleted > s.planEnd);
});
check('065: a locked pension with empty savings leaves spending unpaid, and that counts as running out', () => {
  const args = solo065({ currentAge: 45, retirementAge: 52, pensionPot: 300000, ssIsaBalance: 0, ssIsaContribution: 0 });
  const rows = projectJoint(args);
  const at52 = rows.find(r => r.person1Age === 52);
  assert.strictEqual(at52.pensionWithdrawal, 0);
  assert.strictEqual(at52.extraPensionWithdrawal, undefined);
  assert.ok(at52.unfundedSpending > 30000, `unpaid ${at52.unfundedSpending}`);
  assert.ok(at52.totalPension > 1000, 'money is left, just locked');
  const s = B().planSummary(args);
  assert.strictEqual(s.depleted, at52.year);
  assert.strictEqual(s.succeeds, false);
});
check('065: rows only gain the new fields when they are used', () => {
  const rows = projectJoint(solo065({}));
  const end = CURRENT_YEAR + 81 - 35;
  rows.filter(r => r.year <= end).forEach(r => {
    assert.ok(!('unfundedSpending' in r), `year ${r.year}`);
  });
});

// intent 067: surplus income is reinvested; inheritance respects the ISA allowance.
const solo067 = (o, hh = {}) => ({ inflationRate: 0, withdrawalRate: 4, annualExpenses: 10000, healthcareCosts: 0,
  mortgagePayment: 0, mortgageYears: 0, ...hh,
  person1: person({ currentAge: 66, retirementAge: 66, lifeExpectancy: 90, statePensionAmount: 0, pensionPot: 1000000,
    pensionContribution: 0, employerContribution: 0, pensionGrowth: 0, cashIsaBalance: 0, ssIsaBalance: 0, lisaBalance: 0,
    ssIsaGrowth: 0, otherSavings: [], takeLumpSum: false, inheritanceAmount: 0, ...o }), person2: null });
check('067: surplus after tax and spending goes into the S&S ISA up to £20,000, the rest into General investments', () => {
  const r = projectJoint(solo067({}))[0];
  // Draw £40,000, tax (40,000 - 12,570) x 20% = £5,486, spending £10,000.
  assert.strictEqual(r.pensionWithdrawal, 40000);
  assert.strictEqual(r.incomeTax, 5486);
  assert.strictEqual(r.surplusReinvested, 24514);
  assert.strictEqual(r.p1SsIsa, 20000);
  assert.strictEqual(r.p1OtherSavings, 4514);
  // Nothing is lost: next year's balances carry it forward (0% growth).
  const r1 = projectJoint(solo067({}))[1];
  assert.strictEqual(r1.p1SsIsa + r1.p1OtherSavings, 2 * 24514);
});
check('067: no surplus when spending uses all the income, and the row field is absent', () => {
  const rows = projectJoint(solo067({}, { annualExpenses: 40000 }));
  assert.ok(!('surplusReinvested' in rows[0]));
  assert.strictEqual(rows[0].p1OtherSavings, 0);
});
check('067: a still-working partner\'s spare pay is not reinvested', () => {
  const args = solo067({});
  args.person2 = person({ currentAge: 50, retirementAge: 60, lifeExpectancy: 90, statePensionAmount: 0, pensionPot: 0,
    cashIsaBalance: 0, ssIsaBalance: 0, lisaBalance: 0, otherSavings: [], takeHomePay: 100000, inheritanceAmount: 0 });
  const r = projectJoint(args)[0];
  // Pay covers all the spending, so the whole after-tax pension draw is surplus, and none of the pay.
  assert.strictEqual(r.surplusReinvested, 40000 - 5486);
});
check('067: an inheritance fills the ISA allowance left that year, the rest goes into General investments', () => {
  const r = projectJoint(solo067({ currentAge: 50, retirementAge: 60, ssIsaBalance: 1000, ssIsaContribution: 1000,
    inheritanceAmount: 50000, inheritanceAge: 50 }))[0];
  // £12,000 of the £20,000 allowance is used by contributions, so £8,000 goes into the ISA.
  assert.strictEqual(r.p1SsIsa, 1000 + 8000);
  assert.strictEqual(r.p1OtherSavings, 42000);
});
check('067: headline pension and savings income are in the both-retired year\'s pounds', () => {
  const args = couple({}, {});
  const rows = projectJoint(args);
  const h = B().householdAtRetirement(args, rows);
  const p1Ret = rows.find((r) => r.person1Age === 55);
  const up = Math.pow(1.03, h.year - p1Ret.year);
  near(h.perPerson[0].savingsIncome, (p1Ret.p1Isa + p1Ret.p1OtherSavings) * 0.04 * up);
  const p1Start = rows.find((r) => r.person1Age === B().pensionStartAge(args.person1));
  near(h.perPerson[0].pensionIncome, p1Start.p1Pension * 0.04 * Math.pow(1.03, h.year - p1Start.year));
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
