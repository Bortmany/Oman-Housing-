"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { rentalYield } from "@/lib/calculators/rentalYield";
import { formatOMR, formatPercent } from "@/lib/money";
import { Card, CardTitle } from "@/components/ui/Card";
import { CalcField, FixFieldsNote } from "@/components/calculators/CalcField";
import {
  RENTAL_YIELD_LIMITS,
  noProblems,
  rentalYieldProblems,
} from "@/lib/calculators/limits";

export function RentalYieldForm() {
  const t = useTranslations("calculators.rentalYield");
  const tc = useTranslations("calculators");
  const locale = useLocale();

  const [price, setPrice] = useState(100_000);
  const [rent, setRent] = useState(550);
  const [expenses, setExpenses] = useState(800);

  // Every box is checked against the shared limits; while any is wrong the
  // results stay blank (a negative rent or price has no honest yield).
  const problems = rentalYieldProblems({ price, rent, expenses });
  const valid = noProblems(problems);

  const r = rentalYield({
    purchasePrice: price,
    monthlyRent: rent,
    annualExpenses: expenses,
  });

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card className="space-y-4">
        <CalcField id="price" label={t("purchasePrice")} value={price} onChange={setPrice}
          limit={RENTAL_YIELD_LIMITS.price} problem={problems.price} />
        <CalcField id="rent" label={t("monthlyRent")} value={rent} onChange={setRent}
          limit={RENTAL_YIELD_LIMITS.rent} problem={problems.rent} />
        <CalcField id="expenses" label={t("annualExpenses")} value={expenses} onChange={setExpenses}
          hint={t("annualExpensesHint")}
          limit={RENTAL_YIELD_LIMITS.expenses} problem={problems.expenses} />
      </Card>

      <Card>
        <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
          {tc("results")}
        </h2>
        {!valid ? <FixFieldsNote /> : (
        <dl className="mt-4 space-y-4">
          <div>
            <CardTitle>{t("grossYield")}</CardTitle>
            <dd className="text-3xl font-bold text-teal-800 dark:text-teal-300">
              {formatPercent(r.grossYieldPct, locale)}
            </dd>
          </div>
          <div>
            <CardTitle>{t("netYield")}</CardTitle>
            <dd className="text-3xl font-bold text-stone-900 dark:text-stone-100">
              {formatPercent(r.netYieldPct, locale)}
            </dd>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-stone-200 pt-4 text-sm dark:border-stone-800">
            <div>
              <dt className="text-xs text-stone-500 dark:text-stone-400">{t("annualRent")}</dt>
              <dd className="font-semibold">{formatOMR(r.annualRent, locale)}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500 dark:text-stone-400">{t("annualNet")}</dt>
              <dd className="font-semibold">{formatOMR(r.annualNet, locale)}</dd>
            </div>
          </div>
        </dl>
        )}
      </Card>
    </div>
  );
}
