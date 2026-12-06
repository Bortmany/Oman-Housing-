"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { affordability } from "@/lib/calculators/affordability";
import type { MortgageMode } from "@/lib/calculators/mortgage";
import { formatOMR, formatOMRWhole } from "@/lib/money";
import { Link } from "@/i18n/navigation";
import { Card, CardTitle } from "@/components/ui/Card";
import { Label, Hint } from "@/components/ui/Field";
import { CalcField, FixFieldsNote } from "@/components/calculators/CalcField";
import {
  AFFORDABILITY_LIMITS,
  affordabilityProblems,
  noProblems,
} from "@/lib/calculators/limits";

export function AffordabilityForm() {
  const t = useTranslations("calculators.affordability");
  const tc = useTranslations("calculators");
  const tm = useTranslations("calculators.mortgage");
  const locale = useLocale();

  const [mode, setMode] = useState<MortgageMode>("conventional");
  const [income, setIncome] = useState(1_500);
  const [obligations, setObligations] = useState(200);
  const [down, setDown] = useState(20_000);
  const [rate, setRate] = useState(5.0);
  const [years, setYears] = useState(25);

  // Every box is checked against the shared limits; while any is wrong the
  // results stay blank (never an answer worked out from a swapped-in value).
  const problems = affordabilityProblems({ income, obligations, down, rate, years });
  const valid = noProblems(problems);

  const a = affordability({
    monthlyIncome: valid ? income : 0,
    monthlyObligations: valid ? obligations : 0,
    downPayment: valid ? down : 0,
    annualRatePct: valid ? rate : 0,
    years: valid ? years : 0,
    mode,
  });

  const budget = Math.round(a.maxPropertyPrice);

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card className="space-y-4">
        <div>
          <Label>{tm("mode")}</Label>
          <div className="flex gap-2">
            {(["conventional", "islamic"] as const).map((value) => (
              <button
                key={value}
                id={`mode-${value}`}
                type="button"
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium ring-1 ${
                  mode === value
                    ? "bg-teal-800 text-white ring-teal-800 dark:bg-teal-600 dark:ring-teal-600"
                    : "bg-white text-stone-600 ring-stone-300 hover:bg-stone-100 dark:bg-stone-900 dark:text-stone-300 dark:ring-stone-700 dark:hover:bg-stone-800"
                }`}
              >
                {tm(value)}
              </button>
            ))}
          </div>
          {mode === "islamic" && <Hint>{tm("islamicHint")}</Hint>}
        </div>

        <CalcField id="income" label={t("monthlyIncome")} value={income} onChange={setIncome}
          limit={AFFORDABILITY_LIMITS.income} problem={problems.income} />
        <CalcField id="obligations" label={t("monthlyObligations")} value={obligations}
          onChange={setObligations} hint={t("monthlyObligationsHint")}
          limit={AFFORDABILITY_LIMITS.obligations} problem={problems.obligations} />
        <CalcField id="down" label={t("downPayment")} value={down} onChange={setDown}
          limit={AFFORDABILITY_LIMITS.down} problem={problems.down} />
        <CalcField id="rate" label={mode === "islamic" ? tm("profitRate") : tm("interestRate")}
          value={rate} onChange={setRate} step={0.1}
          limit={AFFORDABILITY_LIMITS.rate} problem={problems.rate} />
        <CalcField id="years" label={tm("years")} value={years} onChange={setYears}
          limit={AFFORDABILITY_LIMITS.years} problem={problems.years} />
      </Card>

      <Card>
        <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
          {tc("results")}
        </h2>
        {!valid ? <FixFieldsNote /> : (<>
        <dl className="mt-4 space-y-4">
          <div>
            <CardTitle>{t("maxPropertyPrice")}</CardTitle>
            <dd className="text-3xl font-bold text-teal-800 dark:text-teal-300">
              {formatOMRWhole(a.maxPropertyPrice, locale)}
            </dd>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-stone-200 pt-4 text-sm dark:border-stone-800">
            <div>
              <dt className="text-xs text-stone-500 dark:text-stone-400">
                {t("maxMonthlyPayment")}
              </dt>
              <dd className="font-semibold">
                {formatOMR(a.maxMonthlyPayment, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500 dark:text-stone-400">
                {t("maxLoan")}
              </dt>
              <dd className="font-semibold">
                {formatOMRWhole(a.maxLoan, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500 dark:text-stone-400">
                {t("totalPaid")}
              </dt>
              <dd className="font-semibold">
                {formatOMRWhole(a.totalPaid, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500 dark:text-stone-400">
                {mode === "islamic" ? tm("totalProfit") : tm("totalInterest")}
              </dt>
              <dd className="font-semibold">
                {formatOMRWhole(a.totalCharge, locale)}
              </dd>
            </div>
          </div>
        </dl>

        {/* The one assumption behind every figure above, said out loud. */}
        <p className="mt-4 rounded-lg bg-stone-100 p-3 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-300">
          {t("dbrNote", { cap: a.dbrCapPct })}
        </p>

        {budget > 0 && (
          <Link
            href={{ pathname: "/properties", query: { maxPrice: String(budget) } }}
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            {t("showHomes")}
          </Link>
        )}
        </>)}
      </Card>
    </div>
  );
}
