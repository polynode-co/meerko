"use client";

import { Bot } from "lucide-react";
import { startTransition, useActionState, useState, useTransition } from "react";
import type { Icp } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { Outcome, Section } from "@/app/app/settings/parts";
import { Button } from "@/components/ui/button";
import { Details } from "@/components/ui/details";
import { LongText, NumberRange } from "@/components/ui/field";
import { TagField } from "@/components/ui/tag-field";
import { COMMA_INDUSTRIES } from "@/lib/entries";

const { clearIcp, saveIcp } = actions;

/** Settings → Ideal customer: who this brand sells to. Every lead in every table is scored 0-100 against it. */
export function IcpCard({ icp, countries }: { icp: Icp | null; /** Its countries by name. */ countries: string[] }) {
  const [state, save, saving] = useActionState(saveIcp, null);
  const [clearing, startClear] = useTransition();
  // Keyed on the saved profile so the form shows what the AI last saved.
  const saved = JSON.stringify(icp);
  // The saved profile that has changes on top of it which aren't saved.
  const [edited, setEdited] = useState<string>();
  const edit = () => setEdited(saved);
  // A refusal about one field shows there; anything else is said beside the button.
  const error = state && !state.ok ? state.error : undefined;
  const countryError = error?.startsWith("Countries") ? error : undefined;
  const sizeError = error && /company size/i.test(error) ? error : undefined;
  return (
    <Section id="icp" title="Ideal customer" note="Say who you sell to, and Meerko shows how well each lead fits, from 0 to 100.">
      {/* Submitted by hand so React doesn't reset it after a refusal: what was typed stays, to be corrected. */}
      <form
        key={saved}
        onChange={edit}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          setEdited(undefined);
          startTransition(() => save(data));
        }}
        className="grid items-start gap-5 @min-[520px]:grid-cols-2"
      >
        <LongText name="summary" label="In one line" defaultValue={icp?.summary ?? ""} placeholder="Owner-run consumer brands that sell on Instagram" wrapClassName="col-span-full" />
        <TagField name="industries" label="Industries" add="Add an industry" defaultValue={icp?.industries} placeholder="Software Development, Financial Services" hint="LinkedIn industry names" known={COMMA_INDUSTRIES} onChange={edit} />
        <TagField name="titles" label="Buyer titles" add="Add a title" defaultValue={icp?.titles} placeholder="Founder, Owner, Head of Marketing" hint="In every language you sell in" onChange={edit} />
        <TagField
          name="countries"
          label="Countries"
          add="Add a country"
          defaultValue={countries}
          placeholder="Spain, United States, UK"
          hint="By name or code (Spain, ES)"
          error={countryError}
          isWrong={(c) => !!countryError?.includes(`"${c}"`)}
          onChange={edit}
        />
        <NumberRange
          label="Company size"
          min={{ name: "minHeadcount", defaultValue: icp?.headcount?.min, label: "Minimum headcount" }}
          max={{ name: "maxHeadcount", defaultValue: icp?.headcount?.max, label: "Maximum headcount" }}
          error={sizeError}
        />
        <TagField name="keywords" label="Keywords" add="Add a word" defaultValue={icp?.keywords} placeholder="instagram, ecommerce" hint="Words a good fit mentions" onChange={edit} />
        <TagField name="exclude" label="Rule out" add="Add a word" defaultValue={icp?.exclude} placeholder="agency, Intern" hint="Words that make a lead a poor fit" onChange={edit} />
        <div className="col-span-full flex flex-wrap items-center gap-x-1 gap-y-2">
          <Button type="submit" size="lg" variant="primary" loading={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
          {icp && (
            <Button variant="ghost" size="lg" loading={clearing} onClick={() => startClear(async () => void (await clearIcp()))}>
              Remove
            </Button>
          )}
          {edited === saved ? (
            <span role="status" className="ml-2.5 flex items-center gap-2 text-[14px] leading-5 font-medium text-kit-text">
              <span aria-hidden className="size-2 rounded-full border border-kit-accent-line bg-kit-accent" />
              Unsaved changes
            </span>
          ) : (
            state &&
            !countryError &&
            !sizeError && (
              <Outcome ok={state.ok} className="ml-2.5">
                {state.ok ? state.message : state.error}
              </Outcome>
            )
          )}
        </div>
      </form>
      <Details>
        <p>The score adds up industry 30, title 25, size 20, country 15 and keywords 10. Anything ruled out caps it at 10.</p>
      </Details>
      {!icp && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px]">
          <Bot aria-hidden className="size-4 shrink-0 text-kit-accent-ink" />
          <span className="font-semibold text-kit-accent-ink">Or ask your AI</span>
          <span className="font-label text-[13px] text-kit-text max-sm:basis-full">“set my ideal customer from my website, acme.com”</span>
        </div>
      )}
    </Section>
  );
}
