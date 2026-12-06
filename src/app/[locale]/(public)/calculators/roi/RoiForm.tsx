"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { roi } from "@/lib/calculators/roi";
import { formatOMR, formatOMRWhole, formatPercent } from "@/lib/money";
import { Card, CardTitle } from "@/components/ui/Card";
import { CalcField, FixFieldsNote } from "@/components/calculators/CalcField";
import { ROI_LIMITS, noProblems, roiProblems } from "@/lib/calculators/limits";
import { TrendChart } from "@/components/charts/TrendChart";

export function RoiForm() {
  const t = useTranslations("calculators.roi");
  const tc = useTranslations("calculators");
  const locale = useLocale();

  const [price, setPrice] = useState(100_000);
  const [down, setDown] = useState(20_000);
  const [rent, setRent] = useState(550);
  const [expenses, setExpenses] = useState(80);
  const [mortgagePmt, setMortgagePmt] = useState(465);
  const [growth, setGrowth] = useState(2);
  const [years, setYears] = useState(10);

  // Every box is checked against the shared limits; while any is wrong the
  // results stay blank (never an answer worked out from an impossible value).
  const problems = roiProblems({ price, down, rent, expenses, mortgagePmt, growth, years });
  const valid = noProblems(problems);

  const r = roi({
    purchasePrice: price,
    downPayment: down,
    monthlyRent: rent,
    monthlyExpenses: expenses,
    monthlyMortgage: mortgagePmt,
    annualAppreciationPct: growth,
    horizonYears: valid ? years : 0,
  });

  const chartData = r.yearly.map((y) => ({
    label: String(y.year),
    cashflow: Math.round(y.cumulativeCashFlow),
  }));

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card className="space-y-4">
        <CalcField id="price" label={t("purchasePrice")} value={price} onChange={setPrice}
          limit={ROI_LIMITS.price} problem={problems.price} />
        <CalcField id="down" label={t("downPayment")} value={down} onChange={setDown}
          limit={ROI_LIMITS.down} problem={problems.down} />
        <CalcField id="rent" label={t("monthlyRent")} value={rent} onChange={setRent}
          limit={ROI_LIMITS.rent} problem={problems.rent} />
        <CalcField id="expenses" label={t("monthlyExpenses")} value={expenses} onChange={setExpenses}
          limit={ROI_LIMITS.expenses} problem={problems.expenses} />
        <CalcField id="mortgagePmt" label={t("monthlyMortgage")} value={mortgagePmt}
          onChange={setMortgagePmt} hint={t("monthlyMortgageHint")}
          limit={ROI_LIMITS.mortgagePmt} problem={problems.mortgagePmt} />
        <CalcField id="growth" label={t("appreciation")} value={growth} onChange={setGrowth}
          step={0.5} hint={t("appreciationHint")}
          limit={ROI_LIMITS.growth} problem={problems.growth} />
        <CalcField id="years" label={t("horizon")} value={years} onChange={setYears}
          limit={ROI_LIMITS.years} problem={problems.years} />
      </Card>

      <Card>
        <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">{tc("results")}</h2>
        {!valid ? <FixFieldsNote /> : (<>
        <dl className="mt-4 space-y-4">
          <div>
            <CardTitle>{t("monthlyCashFlow")}</CardTitle>
            <dd
              className={`text-3xl font-bold ${
                r.monthlyCashFlow >= 0 ? "text-teal-800 dark:text-teal-300" : "text-rose-700 dark:text-rose-400"
              }`}
            >
              {formatOMR(r.monthlyCashFlow, locale)}
            </dd>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-stone-200 pt-4 text-sm dark:border-stone-800">
            <div>
              <dt className="text-xs text-stone-500 dark:text-stone-400">{t("annualCashFlow")}</dt>
              <dd className="font-semibold">{formatOMR(r.annualCashFlow, locale)}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500 dark:text-stone-400">{t("cashOnCash")}</dt>
              <dd className="font-semibold">{formatPercent(r.cashOnCashPct, locale)}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500 dark:text-stone-400">{t("breakEven")}</dt>
              <dd className="font-semibold">
                {r.breakEvenMonths != null
                  ? t("breakEvenMonths", {
                      months: r.breakEvenMonths,
                      years: Math.round(r.breakEvenMonths / 12),
                    })
                  : t("neverBreaksEven")}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500 dark:text-stone-400">
                {t("totalReturn", { years })}
              </dt>
              <dd className="font-semibold">{formatOMRWhole(r.totalReturn, locale)}</dd>
            </div>
          </div>
        </dl>
        {chartData.length > 1 && (
          <div className="mt-6">
            <CardTitle>{t("cumulativeCashFlow")}</CardTitle>
            <div className="mt-2">
              <TrendChart
                data={chartData}
                series={[{ key: "cashflow", name: t("cumulativeCashFlow") }]}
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
