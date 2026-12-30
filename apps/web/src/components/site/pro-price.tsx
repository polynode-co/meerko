"use client";

import { useState } from "react";
import { proPrices } from "@/lib/pricing";
import { Segmented } from "../ui/tabs";
import { display } from "./type";

/** A plan's price: the amount, then what it's per. */
export function Price({ amount, per }: { amount: string; per: string }) {
  return (
    <p className="flex flex-wrap items-end gap-x-2">
      <span className={`${display} text-[52px] leading-none tracking-[-2.6px] text-(--ink)`}>{amount}</span>
      <span className="pb-1 text-[15px] leading-6 text-(--text-muted)">{per}</span>
    </p>
  );
}

/** The Pro card's price with a Monthly / Yearly switch. Yearly shows the per-month equivalent. */
export function ProPrice() {
  const [yearly, setYearly] = useState(false);
  return (
    <div className="flex flex-col gap-6">
      <Segmented
        name="billing"
        label="Billing period"
        options={[
          { value: "month", label: "Monthly" },
          { value: "year", label: "Yearly" },
        ]}
        value={yearly ? "year" : "month"}
        onChange={(v) => setYearly(v === "year")}
      />
      <Price amount={`$${yearly ? Math.round(proPrices.year / 12) : proPrices.month}`} per={yearly ? `/ month, $${proPrices.year} a year` : "/ month"} />
    </div>
  );
}
