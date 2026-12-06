"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { mortgage, type MortgageMode } from "@/lib/calculators/mortgage";
import { formatOMR, formatOMRWhole } from "@/lib/money";
import { Card, CardTitle } from "@/components/ui/Card";
import { Label, Hint } from "@/components/ui/Field";
import { CalcField, FixFieldsNote } from "@/components/calculators/CalcField";
import {
  MORTGAGE_LIMITS,
  mortgageProblems,
  noProblems,
} from "@/lib/calculators/limits";
import { TrendChart } from "@/components/charts/TrendChart";

export function MortgageForm() {
  const t = useTranslations("calculators.mortgage");
  const tc = useTranslations("calculators");
  const locale = useLocale();

  const [mode, setMode] = useState<MortgageMode>("conventional");
  const [price, setPrice] = useState(120_000);
  const [down, setDown] = useState(24_000);
  const [rate, setRate] = useState(5.0);
  const [years, setYears] = useState(25);

  // Every box is checked against the shared limits; while any is wrong the
  // results stay blank (never an answer worked out from a swapped-in value).
  const problems = mortgageProblems({ price, down, rate, years });
  const valid = noProblems(problems);

  const m = mortgage({
    propertyPrice: valid ? price : 0,
    downPayment: valid ? down : 0,
    annualRatePct: valid ? rate : 0,
    years: valid ? years : 0,
    mode,
  });

  const chartData = m.schedule.map((p) => ({
    label: String(Math.round(p.month / 12)),
    balance: Math.round(p.balance),
  }));

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card className="space-y-4">
        <div>
          <Label>{t("mode")}</Label>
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
                    ? "bg-teal-800 text-white ring-teal-800"
                    : "bg-white text-stone-600 ring-stone-300 hover:bg-stone-100 dark:bg-stone-900 dark:text-stone-300 dark:ring-stone-700 dark:hover:bg-stone-800"
                }`}
              >
                {t(value)}
              </button>
            ))}
          </div>
          {mode === "islamic" && <Hint>{t("islamicHint")}</Hint>}
        </div>
        <CalcField id="price" label={t("propertyPrice")} value={price} onChange={setPrice}
          limit={MORTGAGE_LIMITS.price} problem={problems.price} />
        <CalcField id="down" label={t("downPayment")} value={down} onChange={setDown}
          limit={MORTGAGE_LIMITS.down} problem={problems.down} />
        <CalcField id="rate" label={mode === "islamic" ? t("profitRate") : t("interestRate")}
          value={rate} onChange={setRate} step={0.1}
          limit={MORTGAGE_LIMITS.rate} problem={problems.rate} />
        <CalcField id="years" label={t("years")} value={years} onChange={setYears}
          limit={MORTGAGE_LIMITS.years} problem={problems.years} />
      </Card>

      <Card>
        <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
          {tc("results")}
        </h2>
        {!valid ? <FixFieldsNote /> : (<>
        <dl className="mt-4 space-y-4">
          <div>
            <CardTitle>{t("monthlyPayment")}</CardTitle>
            <dd className="text-3xl font-bold text-teal-800 dark:text-teal-300">
              {formatOMR(m.monthlyPayment, locale)}
            </dd>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-stone-200 pt-4 text-sm dark:border-stone-800">
            <div>
              <dt className="text-xs text-stone-500 dark:text-stone-400">{t("loanAmount")}</dt>
              <dd className="font-semibold">
                {formatOMRWhole(m.loanAmount, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500 dark:text-stone-400">{t("totalPaid")}</dt>
              <dd className="font-semibold">
                {formatOMRWhole(m.totalPaid, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500 dark:text-stone-400">
                {mode === "islamic" ? t("totalProfit") : t("totalInterest")}
              </dt>
              <dd className="font-semibold">
                {formatOMRWhole(m.totalCharge, locale)}
              </dd>
            </div>
          </div>
        </dl>
        {chartData.length > 1 && (
          <div className="mt-6">
            <CardTitle>{t("amortization")}</CardTitle>
            <div className="mt-2">
              <TrendChart
                data={chartData}
                series={[{ key: "balance", name: t("amortization") }]}
                height={200}
              />
            </div>
          </div>
        )}
        </>)}
      </Card>
    </div>
  );
}
