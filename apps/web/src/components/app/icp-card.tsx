"use client";

import { Bot } from "lucide-react";
import { startTransition, useActionState, useTransition } from "react";
import type { Icp } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { band, Outcome, SectionHead, sectionText } from "@/app/app/settings/parts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Details } from "@/components/ui/details";
import { errorClass, labelClass, TextInput } from "@/components/ui/field";

const { clearIcp, saveIcp } = actions;

const joined = (v?: string[]) => (v ?? []).join(", ");

/** Settings → Ideal customer: who this brand sells to. Every lead in every table is scored 0-100 against it. */
export function IcpCard({ icp, countries }: { icp: Icp | null; /** Its countries by name. */ countries: string }) {
  const [state, save, saving] = useActionState(saveIcp, null);
  const [clearing, startClear] = useTransition();
  // A refusal about one field shows there; anything else is said beside the button.
  const error = state && !state.ok ? state.error : undefined;
  const countryError = error?.startsWith("Countries") ? error : undefined;
  const sizeError = error && /company size/i.test(error) ? error : undefined;
  const input = (name: string, label: string, value: string, placeholder: string, hint?: string, fieldError?: string) => (
    <TextInput name={name} label={label} defaultValue={value} placeholder={placeholder} hint={hint} error={fieldError} />
  );
  return (
    <section id="icp" className="scroll-mt-6">
      <SectionHead title="Ideal customer" note="who your AI looks for · every lead is scored against it" />
      <p className={sectionText}>Say who you sell to, and Meerko shows how well each lead fits, from 0 to 100.</p>
      <Card>
        {/* Keyed on the saved profile so the form shows what the AI last saved. Submitted by hand so React doesn't
            reset it after a refusal: what was typed stays, to be corrected. */}
        <form
          key={JSON.stringify(icp)}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            startTransition(() => save(data));
          }}
          className="grid gap-x-3 gap-y-3.5 p-[18px] sm:grid-cols-2"
        >
          <div className="sm:col-span-2">{input("summary", "In one line", icp?.summary ?? "", "Owner-run consumer brands that sell on Instagram")}</div>
          {input("industries", "Industries", joined(icp?.industries), "Software Development, Financial Services", "LinkedIn industry names, comma-separated")}
          {input("titles", "Buyer titles", joined(icp?.titles), "Founder, Owner, Head of Marketing", "In every language you sell in")}
          {input("countries", "Countries", countries, "Spain, United States, UK", "By name or code (Spain, ES), comma-separated", countryError)}
          <div role="group" aria-labelledby="icp-size" className="flex min-w-0 flex-col gap-1.5">
            <span id="icp-size" className={labelClass}>
              Company size
            </span>
            <span className="flex items-center gap-2">
              <TextInput name="minHeadcount" type="number" min={0} defaultValue={icp?.headcount?.min ?? ""} placeholder="Min" aria-label="Minimum headcount" aria-invalid={!!sizeError || undefined} />
              <span className="text-[14px] text-kit-muted">to</span>
              <TextInput name="maxHeadcount" type="number" min={0} defaultValue={icp?.headcount?.max ?? ""} placeholder="Max" aria-label="Maximum headcount" aria-invalid={!!sizeError || undefined} />
            </span>
            {sizeError && (
              <p role="alert" className={errorClass}>
                {sizeError}
              </p>
            )}
          </div>
          {input("keywords", "Keywords", joined(icp?.keywords), "instagram, ecommerce", "Words a good fit mentions")}
          {input("exclude", "Rule out", joined(icp?.exclude), "agency, Intern", "Words that make a lead a poor fit")}
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <Button type="submit" loading={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
            {icp && (
              <Button variant="ghost" loading={clearing} onClick={() => startClear(async () => void (await clearIcp()))}>
                Remove
              </Button>
            )}
            {state && !countryError && !sizeError && (
              <Outcome ok={state.ok} className="ml-1">
                {state.ok ? state.message : state.error}
              </Outcome>
            )}
          </div>
        </form>
        <div className="border-t border-kit-line px-[18px] py-3">
          <Details>
            <p>The score adds up industry 30, title 25, size 20, country 15 and keywords 10. Anything ruled out caps it at 10.</p>
          </Details>
        </div>
        {!icp && (
          <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px] ${band}`}>
            <Bot aria-hidden className="size-4 shrink-0 text-kit-accent-ink" />
            <span className="font-semibold text-kit-accent-ink">Or ask your AI</span>
            <span className="font-label text-[13px] text-kit-text max-sm:basis-full">“set my ideal customer from my website, acme.com”</span>
          </div>
        )}
      </Card>
    </section>
  );
}
