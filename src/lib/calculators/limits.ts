// Pure functions — no UI, no I/O. The one place every calculator's input
// limits live (mortgage, affordability, ROI, rental yield).
//
// Why: a calculator that quietly swaps an impossible input for 0 (or works
// with it) shows a confident, wrong answer — a 99% rate became "Total
// interest OMR 0", a 9999% growth rate a 27-digit fortune. So every box is
// checked against a sensible range here, the form rings the box red with a
// short note, and the results stay blank until every box is valid. The
// browser's own min/max is only a hint (it can be typed past or pasted over),
// so these checks are the real ones. Tested in calculators.test.ts.

export type LimitUnit = "amount" | "percent" | "years";

export type FieldLimit = { min: number; max: number; unit: LimitUnit };

/** Every limit, by what the box holds. Amounts are OMR. */
export const CALC_LIMITS = {
  /** A property's price: more than nothing, and far beyond any real listing. */
  price: { min: 1, max: 10_000_000, unit: "amount" },
  /** Cash put down / saved: up to the same ceiling as a price. */
  downPayment: { min: 0, max: 10_000_000, unit: "amount" },
  /** Interest or profit rate: 0% is a real (if rare) offer; no real rate nears 30%. */
  ratePct: { min: 0, max: 30, unit: "percent" },
  /** Financing term: banks in Oman go up to 25-30 years; 35 leaves headroom. */
  loanYears: { min: 1, max: 35, unit: "years" },
  /** A monthly salary or commitment. */
  monthlyIncome: { min: 0, max: 100_000, unit: "amount" },
  /** Monthly rent, costs or a financing payment. */
  monthlyAmount: { min: 0, max: 100_000, unit: "amount" },
  /** Yearly running costs (12 x the monthly ceiling). */
  annualAmount: { min: 0, max: 1_200_000, unit: "amount" },
  /** Yearly change in value: a fall is allowed; beyond ±20% a year is not a plan. */
  growthPct: { min: -20, max: 20, unit: "percent" },
  /** How long the investment is held. */
  horizonYears: { min: 1, max: 30, unit: "years" },
} as const satisfies Record<string, FieldLimit>;

/** What is wrong with one box: out of range, or a down payment above the price. */
export type CalcFieldProblem = "range" | "downOverPrice";

export type CalcProblems<K extends string> = Partial<Record<K, CalcFieldProblem>>;

/** Is this a usable number inside the limit (both ends included)? */
export function withinLimit(value: number, limit: FieldLimit): boolean {
  return Number.isFinite(value) && value >= limit.min && value <= limit.max;
}

/** Every box that is out of its range. */
export function rangeProblems<K extends string>(
  values: Record<K, number>,
  limits: Record<K, FieldLimit>,
): CalcProblems<K> {
  const problems: CalcProblems<K> = {};
  for (const key of Object.keys(limits) as K[]) {
    if (!withinLimit(values[key], limits[key])) problems[key] = "range";
  }
  return problems;
}

/** True when nothing is wrong — the only time a calculator shows results. */
export function noProblems(problems: CalcProblems<string>): boolean {
  return Object.keys(problems).length === 0;
}

// ---------- One set of boxes per calculator ----------

export const MORTGAGE_LIMITS = {
  price: CALC_LIMITS.price,
  down: CALC_LIMITS.downPayment,
  rate: CALC_LIMITS.ratePct,
  years: CALC_LIMITS.loanYears,
};
export type MortgageField = keyof typeof MORTGAGE_LIMITS;

export function mortgageProblems(v: Record<MortgageField, number>): CalcProblems<MortgageField> {
  const problems = rangeProblems(v, MORTGAGE_LIMITS);
  // Putting down more than the price is not a loan at all.
  if (!problems.price && !problems.down && v.down > v.price) problems.down = "downOverPrice";
  return problems;
}

export const AFFORDABILITY_LIMITS = {
  income: CALC_LIMITS.monthlyIncome,
  obligations: CALC_LIMITS.monthlyIncome,
  down: CALC_LIMITS.downPayment,
  rate: CALC_LIMITS.ratePct,
  years: CALC_LIMITS.loanYears,
};
export type AffordabilityField = keyof typeof AFFORDABILITY_LIMITS;

export function affordabilityProblems(
  v: Record<AffordabilityField, number>,
): CalcProblems<AffordabilityField> {
  return rangeProblems(v, AFFORDABILITY_LIMITS);
}

export const ROI_LIMITS = {
  price: CALC_LIMITS.price,
  down: CALC_LIMITS.downPayment,
  rent: CALC_LIMITS.monthlyAmount,
  expenses: CALC_LIMITS.monthlyAmount,
  mortgagePmt: CALC_LIMITS.monthlyAmount,
  growth: CALC_LIMITS.growthPct,
  years: CALC_LIMITS.horizonYears,
};
export type RoiField = keyof typeof ROI_LIMITS;

export function roiProblems(v: Record<RoiField, number>): CalcProblems<RoiField> {
  const problems = rangeProblems(v, ROI_LIMITS);
  // A cash purchase puts down the whole price — never more.
  if (!problems.price && !problems.down && v.down > v.price) problems.down = "downOverPrice";
  return problems;
}

export const RENTAL_YIELD_LIMITS = {
  price: CALC_LIMITS.price,
  rent: CALC_LIMITS.monthlyAmount,
  expenses: CALC_LIMITS.annualAmount,
};
export type RentalYieldField = keyof typeof RENTAL_YIELD_LIMITS;

export function rentalYieldProblems(
  v: Record<RentalYieldField, number>,
): CalcProblems<RentalYieldField> {
  return rangeProblems(v, RENTAL_YIELD_LIMITS);
}
