"use client";

import { ArrowRight, Search, Table2 } from "lucide-react";
import { startTransition, useActionState, useId, useState } from "react";
import type { LocationCheck } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { Button, linkClass } from "@/components/ui/button";
import { capsLabel, Card, CardHead } from "@/components/ui/card";
import { Field, Select, TextInput } from "@/components/ui/field";
import { Segmented } from "@/components/ui/tabs";
import { Notice, Outcome } from "@/components/ui/notice";

const { findLeads } = actions;

const regionName = (code: string) => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
};

/**
 * How the last count read each location: "Spain → ES" for countries, and a warning for a value that isn't one, which
 * Icypeas matches as text (right for a city, a silent zero for a typo).
 */
function LocationReadout({ locations }: { locations: LocationCheck[] }) {
  if (!locations.length) return null;
  const countries = locations.filter((l) => l.country);
  const others = locations.filter((l) => !l.country);
  return (
    <span aria-live="polite" className="flex flex-col gap-1.5">
      {countries.length > 0 && (
        <span className="flex flex-wrap gap-1.5">
          {countries.map((l) => (
            <span key={l.value} className="rounded-[4px] bg-kit-soft px-1.5 py-0.5 font-label text-[12px] text-kit-text">
              {l.value.trim().toUpperCase() === l.country ? `${l.country} · ${regionName(l.country!)}` : `${l.value} → ${l.country}`}
            </span>
          ))}
        </span>
      )}
      {others.map((l) => (
        <span key={l.value} role="status" className={`text-[13px] leading-[1.4] ${l.suggestion ? "text-kit-danger" : "text-kit-muted"}`}>
          {l.suggestion ? (
            <>
              &ldquo;{l.value}&rdquo; isn&apos;t a country we know. Did you mean {regionName(l.suggestion)} ({l.suggestion})?
            </>
          ) : (
            <>&ldquo;{l.value}&rdquo; isn&apos;t a country, so it&apos;s matched as text, like a city or region.</>
          )}
        </span>
      ))}
    </span>
  );
}

/** An error, with the "Buy more credits" address the API ends some of them with as a link of its own. */
function SearchError({ error }: { error: string }) {
  const buy = error.match(/^(.*?)\.? Buy more credits: (https?:\/\/\S+)$/s);
  return (
    <div className="flex basis-full flex-col items-start gap-3">
      <Outcome>{buy ? `${buy[1]}.` : error}</Outcome>
      {buy && (
        <a href={buy[2]} className={linkClass}>
          Buy more credits <ArrowRight aria-hidden />
        </a>
      )}
    </div>
  );
}

function Headcount({ label }: { label: string }) {
  const id = useId();
  return (
    <Field id={id} label={label}>
      <span className="flex items-center gap-2.5 text-[14px] text-kit-muted">
        <TextInput id={id} name="minHeadcount" type="number" min={0} aria-label="Minimum headcount" placeholder="Min" />
        to
        <TextInput name="maxHeadcount" type="number" min={0} aria-label="Maximum headcount" placeholder="Max" />
      </span>
    </Field>
  );
}

/**
 * Search people or companies, count them for free, then save some into a table. `credits` is the balance on Meerko
 * Cloud, or null where searches aren't metered (self-hosting, or the workspace's own Icypeas key). `children` goes
 * under the "Add them to a table" card.
 */
export function FindLeads({ tables, credits, children }: { tables: { id: string; name: string }[]; credits: number | null; children?: React.ReactNode }) {
  const [kind, setKind] = useState<"people" | "companies">("people");
  const [tableId, setTableId] = useState("");
  const [intent, setIntent] = useState<"count" | "add">("count");
  const [limit, setLimit] = useState(25);
  const [state, dispatch, pending] = useActionState(findLeads, null);
  // What the balance pays for: the search stops there, however many are asked for.
  const affordable = credits === null ? limit : Math.min(limit, Math.max(0, credits));
  // The last count, while its tab is the one showing: the other tab's count isn't this search's.
  const counted = state?.ok && state.kind === kind ? state : null;
  // Shown beside the button that was pressed: at the bottom of a long form it's off-screen on a phone.
  const error = (forIntent: "count" | "add") => (state && !state.ok && intent === forIntent ? <SearchError error={state.error} /> : null);

  // Submitted by hand rather than with `action={…}`, which resets the form afterwards: counting shouldn't clear the
  // filters you're refining. The submitter carries `intent` (count or add).
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    setIntent(data.get("intent") === "add" ? "add" : "count");
    startTransition(() => dispatch(data));
  };

  return (
    <form onSubmit={submit} className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_360px]">
      <Card>
        <CardHead title="Who do you sell to?" className="!py-3">
          <Segmented
            name="kind"
            label="Search for"
            value={kind}
            onChange={(v) => setKind(v as typeof kind)}
            options={[
              { value: "people", label: "People" },
              { value: "companies", label: "Companies" },
            ]}
          />
        </CardHead>
        {/* One set of fields per tab, so switching keeps each search as it was. The hidden one is disabled, which
            leaves it out of the form data. */}
        {(["people", "companies"] as const).map((k) => (
          <fieldset key={k} disabled={kind !== k} hidden={kind !== k} className="grid min-w-0 items-start gap-x-4 gap-y-[18px] p-[18px] sm:grid-cols-2">
            <legend className="sr-only">{k === "people" ? "People filters" : "Company filters"}</legend>
            {k === "people" ? (
              <>
                <TextInput name="titles" label="Job titles" hint="Comma-separated. Add variants and other languages." placeholder="CTO, VP Engineering" />
                <TextInput name="excludeTitles" label="Exclude titles" hint="Comma-separated." placeholder="Intern, Assistant" />
              </>
            ) : (
              <TextInput name="names" label="Company names" hint="Comma-separated." placeholder="Acme, Globex" />
            )}
            <div className="flex min-w-0 flex-col gap-1.5">
              <TextInput name="location" label={k === "people" ? "Location" : "Headquarters"} hint="Countries by name or code (Spain, ES), or a city or region." placeholder="Spain" />
              {kind === k && counted && <LocationReadout locations={counted.locations ?? []} />}
            </div>
            <TextInput name="industry" label="Industry" hint="LinkedIn industry names." placeholder="Software Development" />
            <TextInput name="keywords" label="Keywords" hint={k === "people" ? "Words in their profile." : "Words that describe the company."} placeholder="fintech, payments" />
            <Headcount label={k === "people" ? "Company headcount" : "Headcount"} />
          </fieldset>
        ))}
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-3 border-t border-kit-line bg-kit-head px-[18px] py-3.5">
          <Button type="submit" name="intent" value="count" disabled={pending} loading={pending && intent === "count"} icon={<Search aria-hidden />}>
            {pending && intent === "count" ? "Counting…" : "Count matches"}
          </Button>
          {counted?.total !== undefined && (
            <span aria-live="polite" className="flex items-baseline gap-1.5">
              <span className="font-head text-[24px] leading-none font-semibold tracking-[-0.6px] text-kit-text">{counted.total.toLocaleString("en")}</span>
              <span className="text-[14px] text-kit-muted">{counted.total === 1 ? "match" : "matches"}</span>
            </span>
          )}
          <span className="ml-auto text-[13px] font-medium text-kit-success">free</span>
          {error("count")}
        </div>
      </Card>

      <div className="flex min-w-0 flex-col gap-4">
        <Card>
          <CardHead title="Add them to a table" className="lg:min-h-[65px]" />
          <div className="flex flex-col gap-4 p-[18px]">
            <TextInput name="limit" type="number" min={1} max={1000} defaultValue={25} required label="How many" hint="Up to 1,000 at a time." onChange={(e) => setLimit(Number(e.target.value) || 0)} />
            <Select name="tableId" label="Table" value={tableId} onChange={(e) => setTableId(e.target.value)}>
              <option value="">A new table</option>
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
            {!tableId && <TextInput name="tableName" label="New table name" placeholder="Named after your search" />}
            {credits !== null && (
              <div className="flex items-center justify-between gap-3 border-t border-kit-line pt-3.5">
                <span className={capsLabel}>Cost</span>
                <span className="text-right text-[14px] font-medium text-kit-text">
                  {affordable.toLocaleString("en")} {affordable === 1 ? "credit" : "credits"} · {Math.max(0, credits - limit).toLocaleString("en")} left
                </span>
              </div>
            )}
            {credits !== null && affordable < limit && (
              <Notice
                action={
                  <a href="/app/workspace#billing" className={linkClass}>
                    Buy more credits <ArrowRight aria-hidden />
                  </a>
                }
              >
                {affordable === 0
                  ? "You have no credits left."
                  : `Your ${affordable.toLocaleString("en")} ${affordable === 1 ? "credit is" : "credits are"} enough for ${affordable.toLocaleString("en")} ${affordable === 1 ? "lead" : "leads"}.`}
              </Notice>
            )}
            <Button type="submit" name="intent" value="add" variant="primary" marked full disabled={pending} loading={pending && intent === "add"} icon={<Table2 aria-hidden />}>
              {pending && intent === "add" ? "Adding…" : "Find and add"}
            </Button>
            {error("add")}
          </div>
        </Card>
        {children}
      </div>
    </form>
  );
}
