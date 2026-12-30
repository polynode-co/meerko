"use client";

import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";
import { type BillingPeriod, plan, planPrice, yearSaving } from "@/lib/pricing";
import { LogoMark } from "../ui/brand";
import { Ticks } from "../ui/marks";

// The one plan, on the home page and /pricing. Every figure comes from lib/pricing.ts, the colours from the page's
// --accent. It lays itself out by its own width, not the screen's: from 540px the switch sits next to the name.

const title = "font-head text-[22px] leading-[1.25] tracking-[-0.1px] text-[#0a0a0a] @min-[540px]:text-[24px] @min-[540px]:tracking-[-0.7px]";
const divider = "h-px bg-[#919191]/38";

function Features({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-[11px]">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 font-head text-[15px] leading-[1.33] tracking-[-0.1px] text-[#0a0a0a]/70 @min-[540px]:text-[17px] @min-[540px]:leading-[1.25]">
          <span aria-hidden className="grid size-[23px] shrink-0 place-items-center rounded-full border border-(--accent-line) text-(--accent-ink)">
            <Check className="size-[13px]" strokeWidth={1.75} />
          </span>
          <span className="pt-0.5 text-balance">{item}</span>
        </li>
      ))}
    </ul>
  );
}

function PeriodSwitch({ value, onChange }: { value: BillingPeriod; onChange: (period: BillingPeriod) => void }) {
  return (
    <div role="group" aria-label="Billing period" className="grid h-11 grid-cols-2 rounded-[16px] bg-[#f5f5f5] p-[3px] @max-[300px]:grid-cols-[2fr_3fr]">
      {(["month", "year"] as const).map((period) => (
        <button
          key={period}
          type="button"
          aria-pressed={value === period}
          onClick={() => onChange(period)}
          className={`flex h-[38px] items-center justify-center gap-2 rounded-[13px] text-[15px] font-medium transition @max-[300px]:gap-1.5 @max-[300px]:text-[14px] ${value === period ? "bg-white text-[#111] shadow-[0_1px_3px_rgb(0_0_0/0.12)]" : "text-[#5e5e5e] hover:text-[#111]"}`}
        >
          {period === "year" ? "Annual" : "Monthly"}
          {period === "year" && <span className="rounded-full bg-(--accent) px-2 py-0.5 text-[12px] leading-[1.5] font-semibold whitespace-nowrap text-[#0a0a0a]">Save {yearSaving}%</span>}
        </button>
      ))}
    </div>
  );
}

/** `as` is the level of the card's name; `payNow` adds the way to Pro for who doesn't want to try it first. */
export function PlanCard({ as: Name = "h2", payNow = false }: { as?: "h2" | "h3"; payNow?: boolean }) {
  const [period, setPeriod] = useState<BillingPeriod>("month");
  const { amount, per } = planPrice(period);
  const Part = Name === "h2" ? "h3" : "h4";
  return (
    // data-plan, data-plan-top: the home page's strip colours them once its lines arrive (home/plans.module.css).
    <div data-plan className="@container relative w-full border border-(--accent-line) bg-white font-sans text-[#0a0a0a] shadow-[0_12px_40px_rgb(0_0_0/0.05)]">
      <div data-plan-top className="flex h-[72px] items-center gap-3 bg-[#fff6d6] px-6 @min-[540px]:h-[88px] @min-[540px]:px-[35px]">
        <LogoMark size={50} />
        <Name className="font-head text-[26px] leading-[1.25] tracking-[-0.7px]">Meerko</Name>
      </div>
      <div className="mx-[17px] mt-[19px] max-w-[313px] @min-[540px]:absolute @min-[540px]:top-[21px] @min-[540px]:right-[35px] @min-[540px]:m-0 @min-[540px]:w-[313px]">
        <PeriodSwitch value={period} onChange={setPeriod} />
      </div>
      <div className="flex flex-col px-6 pt-[18px] pb-7 @min-[540px]:px-[35px] @min-[540px]:pt-[22px]">
        <p aria-live="polite" className="flex flex-wrap items-end gap-x-2 text-[#111]">
          <span className="text-[48px] leading-[1.1] font-semibold @min-[540px]:text-[64px]">{amount}</span>
          <span className="pb-[5px] text-[16px] leading-[1.4] text-[#6b6b76] @min-[540px]:pb-3">{per}</span>
        </p>
        <p className={`${title} mt-2 @min-[540px]:mt-2.5`}>{plan.credits}</p>
        <a href={plan.href} className="group relative mt-[18px] flex h-[54px] w-full items-center gap-4 bg-[#eaeaea] pr-3 pl-[7px] font-head text-[17px] leading-[1.18] tracking-[-0.1px] transition hover:bg-[#e0e0e0] @min-[380px]:max-w-[306px] @min-[540px]:mt-[22px]">
          <Ticks />
          <span className="relative grid size-10 shrink-0 place-items-center bg-(--accent)">
            <Ticks />
            <ArrowRight aria-hidden className="size-[18px] transition group-hover:translate-x-0.5 motion-reduce:transition-none" strokeWidth={1.75} />
          </span>
          {plan.cta}
        </a>
        <p className="mt-2.5 text-[14px] leading-[1.5] tracking-[-0.2px] text-[#5e5e5e] @min-[540px]:mt-3 @min-[540px]:text-[15px]">{plan.note}</p>
        {payNow && (
          <p className="text-[14px] leading-[1.5] tracking-[-0.2px] text-[#5e5e5e] @min-[540px]:text-[15px]">
            Want to pay right away?{" "}
            <a href={plan.proHref} className="inline-block py-1 underline underline-offset-4 hover:text-black">
              Get Pro
            </a>
          </p>
        )}
        <span className={`${divider} mt-[19px] mb-4 @min-[540px]:mt-6 @min-[540px]:mb-[17px]`} />
        <Part className={`${title} mb-3.5`}>What you get</Part>
        <Features items={plan.features} />
        <Part className={`${title} mt-6 mb-3.5`}>With the paid plan (Pro)</Part>
        <Features items={plan.paidFeatures} />
        <span className={`${divider} mt-[19px] mb-4`} />
        <p className="text-[14px] leading-[1.5] tracking-[-0.2px] text-[#6b6b6b]">{plan.free}</p>
      </div>
    </div>
  );
}
