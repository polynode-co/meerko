"use client";

import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";
import { foundingOffer, freePlan, proPlan, proPrices } from "@/lib/pricing";
import css from "./home.module.css";
import { Tag, Ticks, body, h3 } from "./parts";

// The plan cards and their Monthly / Annual switch. Every figure comes from lib/pricing.ts.

const yearSaving = Math.round(100 * (1 - proPrices.year / (12 * proPrices.month)));
const foundingFirstYear = Math.round((proPrices.year * (100 - foundingOffer.percentOff)) / 100);

function Pill({ children, strong = false }: { children: React.ReactNode; strong?: boolean }) {
  return (
    <span
      className={`${css.mono} rounded-full px-3 py-0.5 text-[12px] leading-[26px] tracking-[-0.4px] text-[#0a0a0a] ${strong ? "bg-linear-to-b from-(--accent) to-(--glow-pale)" : "bg-linear-to-b from-[#f6f6f6] to-[#e4e4e4]"}`}
    >
      {children}
    </span>
  );
}

function PlanCard({ name, price, per, title, note, features, cta, href, children }: { name: string; price: string; per: string; title: string; note: string; features: string[]; cta: string; href: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-10 border border-black/12 bg-white p-3.5 shadow-[0_12px_40px_rgb(0_0_0/0.05)]">
      <div className="flex flex-col gap-10 p-2.5">
        <div className="flex flex-col gap-3">
          <Tag as="h3">{name}</Tag>
          <p className={`${css.inter} flex items-end gap-2.5`}>
            <span className="text-[40px] leading-[1.1] font-semibold text-[#111]">{price}</span>
            <span className="pb-1 text-[15px] leading-[1.4] text-[#6b6b76]">{per}</span>
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <p className={h3}>{title}</p>
          <p className={`${css.inter} text-[16px] leading-[1.63] tracking-[-0.4px]`}>{note}</p>
          <span className="h-px bg-[#919191]/50" />
          {children}
        </div>
      </div>
      <div className="flex flex-col gap-7">
        <a href={href} className={`${body} group relative flex h-[54px] w-fit items-center gap-4 bg-[#eaeaea] pr-6 pl-[7px] transition hover:bg-[#e0e0e0]`}>
          <Ticks />
          <span className="relative grid size-10 place-items-center bg-(--accent)">
            <Ticks />
            <ArrowRight aria-hidden className="size-[18px] transition group-hover:translate-x-0.5" strokeWidth={1.75} />
          </span>
          {cta}
        </a>
        <div className="flex flex-col gap-5 px-2.5 pt-6 pb-8 sm:px-[26px]">
          <p className={`${h3} text-center`}>What&apos;s included</p>
          <ul className="flex flex-col gap-3">
            {features.map((f) => (
              <li key={f} className={`${body} flex items-start gap-2.5 text-[#0a0a0a]/70`}>
                <span aria-hidden className="grid size-[23px] shrink-0 place-items-center rounded-full border border-(--accent-line) text-(--accent-ink)">
                  <Check className="size-[13px]" strokeWidth={1.75} />
                </span>
                <span className="pt-0.5">{f}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function Plans({ offerOpen }: { offerOpen: boolean }) {
  const [yearly, setYearly] = useState(false);
  const tab = "flex h-[38px] items-center justify-center gap-2 rounded-[13px] text-[15px] font-medium transition";
  return (
    <>
      <div role="group" aria-label="Billing period" className={`${css.inter} grid h-11 w-full max-w-[313px] grid-cols-2 rounded-[16px] bg-[#f5f5f5] p-[3px]`}>
        {[false, true].map((y) => (
          <button
            key={String(y)}
            type="button"
            aria-pressed={yearly === y}
            onClick={() => setYearly(y)}
            className={`${tab} ${yearly === y ? "bg-white text-[#111] shadow-[0_1px_3px_rgb(0_0_0/0.12)]" : "text-[#5e5e5e] hover:text-[#111]"}`}
          >
            {y ? "Annual" : "Monthly"}
            {y && <span className="rounded-full bg-(--accent) px-2 py-0.5 text-[12px] leading-[1.5] font-semibold whitespace-nowrap text-[#0a0a0a]">Save {yearSaving}%</span>}
          </button>
        ))}
      </div>
      <div className="grid w-full max-w-[1400px] items-start gap-10 pt-[34px] pb-[60px] lg:grid-cols-2 lg:px-10">
        <PlanCard
          name={proPlan.name}
          price={`$${yearly ? Math.round(proPrices.year / 12) : proPrices.month}`}
          per={yearly ? `/month, $${proPrices.year} billed yearly` : "/month"}
          title={`${proPlan.sub}.`}
          note="For founders and teams sending every week."
          features={proPlan.features}
          cta={proPlan.cta}
          href={proPlan.href}
        >
          <div className="flex flex-wrap items-center gap-[9px]">
            <Pill>Gmail</Pill>
            <Pill>Outlook</Pill>
            {offerOpen && <Pill strong>Founding offer</Pill>}
          </div>
          {offerOpen && (
            <p className={`${css.inter} text-[14px] leading-[1.55] text-black/70`}>
              {foundingOffer.percentOff}% off your first year of annual Pro: ${foundingFirstYear}. For the first {foundingOffer.places} customers, until {foundingOffer.until}.
            </p>
          )}
        </PlanCard>
        <PlanCard
          name={freePlan.name}
          price={freePlan.price}
          per={freePlan.per}
          title={`${freePlan.sub}.`}
          note="For trying it on your own customers first."
          features={freePlan.features}
          cta={freePlan.cta}
          href={freePlan.href}
        />
      </div>
    </>
  );
}
