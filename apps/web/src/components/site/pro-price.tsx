"use client";

import { BadgePercent } from "lucide-react";
import { useState } from "react";
import { foundingFirstYear, foundingOffer, proPrices } from "@/lib/pricing";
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

/**
 * The Pro card's price with a Monthly / Yearly switch. Yearly shows the per-month equivalent and the founding offer
 * while it runs (the offer itself is checked at Checkout: places left and each workspace's 30-day window).
 */
export function ProPrice() {
  const [yearly, setYearly] = useState(false);
  const offerOpen = Date.now() < Date.parse(foundingOffer.endsAt);
  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label="Billing period" className="flex w-fit rounded-[10px] border border-(--line) bg-white p-0.5">
        {(["Monthly", "Yearly"] as const).map((label) => {
          const on = (label === "Yearly") === yearly;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={on}
              onClick={() => setYearly(label === "Yearly")}
              className={`h-8 rounded-[7px] px-3 text-[14px] transition ${on ? "bg-(--surface-2) font-semibold text-(--ink)" : "text-(--text-muted) hover:text-(--ink)"}`}
            >
              {label}
            </button>
          );
        })}
      </div>
      <Price amount={`$${yearly ? Math.round(proPrices.year / 12) : proPrices.month}`} per={yearly ? `/ month, $${proPrices.year} a year` : "/ month"} />
      {yearly && offerOpen && (
        <p className="flex gap-2.5 rounded-[10px] border border-(--line) px-3.5 py-3 text-[14px] leading-[22px] font-medium text-(--ink)">
          <BadgePercent aria-hidden className="mt-[3px] size-4 shrink-0 text-(--accent-ink)" strokeWidth={1.75} />
          <span>
            Founding offer: {foundingOffer.percentOff}% off your first year (${foundingFirstYear}) for the first {foundingOffer.places} customers, until {foundingOffer.until}.
          </span>
        </p>
      )}
    </div>
  );
}
