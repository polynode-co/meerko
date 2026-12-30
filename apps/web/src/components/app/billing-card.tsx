"use client";

import type { ReactNode } from "react";
import type { Billing } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { divider, rowSub, Section, StatusWord } from "@/app/app/settings/parts";
import { Button } from "@/components/ui/button";
import { capsLabel } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

const { buyCredits, manageBilling, upgradeToPro } = actions;

// Credits are always $1 = 100. Pro's prices come from the API (core/billing.ts PRO_PRICES, as in stripe.tf).
const PACK_OPTIONS = [1, 5, 10, 25];
const dollars = (credits: number) => `$${(credits / 100).toLocaleString("en")}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });

const figure = "font-head text-[28px] leading-[1.2] font-semibold tracking-[-0.8px] text-kit-text";

function Fact({ name, children, className = "" }: { name: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col gap-2 ${className}`}>
      <span className={capsLabel}>{name}</span>
      {children}
    </div>
  );
}

/** Plan, balance and the Stripe buttons. Only owners can pay; everyone else sees the state. */
export function BillingCard({
  billing,
  canManage,
  paid,
  error,
}: {
  billing: Extract<Billing, { enabled: true }>;
  canManage: boolean;
  /** Set when Stripe Checkout sends the browser back (`?billing=pro|credits`). */
  paid?: string;
  /** Why a billing action was refused (`?billing_error=`). */
  error?: string;
}) {
  const pro = billing.plan === "pro";
  const pastDue = billing.status === "past_due";
  const end = billing.current_period_end;
  const monthly = billing.pro_monthly_credits.toLocaleString("en");
  const renewal = pastDue
    ? { label: "Payment", value: "failed", sub: "update your card in Manage billing to keep Pro" }
    : end
      ? {
          label: billing.cancel_at_period_end ? "Ends" : "Renews",
          value: day(end),
          sub: billing.cancel_at_period_end
            ? "then back to Free"
            : billing.interval === "year"
              ? `annual · +${monthly} credits every month`
              : `+${monthly} credits`,
        }
      : null;
  const cost = (what: string, credits: number, note?: string) => (
    <span className="whitespace-nowrap">
      {what} <b className="ml-0.5 font-semibold text-kit-text">{credits}</b>
      {note && ` ${note}`}
    </span>
  );

  return (
    <Section
      id="billing"
      title="Plan & credits"
      note="Shared by all your workspaces"
      actions={
        canManage &&
        billing.has_customer && (
          <form action={manageBilling}>
            <Button type="submit" size="sm" variant={pastDue ? "primary" : "filled"}>
              Manage billing
            </Button>
          </form>
        )
      }
    >
      {(paid === "pro" || paid === "credits") && (
        // Checkout returns before Stripe's webhook lands, so the balance may lag by a few seconds.
        <Notice tone="success">
          {paid === "pro" ? "Welcome to Pro. Your monthly credits" : "Payment received. Your credits"} are added as soon as Stripe confirms the payment, usually
          within seconds. Refresh if the balance hasn&apos;t changed yet.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}

      <div className="grid grid-cols-2 gap-x-6 gap-y-5 @min-[520px]:grid-cols-[170fr_150fr_290fr]">
        <Fact name="Plan">
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className={figure}>{pro ? "Pro" : "Free"}</span>
            {pro && <StatusWord tone={pastDue ? "bad" : "good"}>{pastDue ? "past due" : "active"}</StatusWord>}
          </span>
        </Fact>
        <Fact name="Credits">
          <span className="flex flex-wrap items-baseline gap-x-1.5">
            <span className={figure}>{billing.balance.toLocaleString("en")}</span>
            <span className={rowSub}>left</span>
          </span>
        </Fact>
        <Fact name={renewal?.label ?? "Renews"} className="@max-[520px]:col-span-2">
          {renewal ? (
            <span className="flex flex-col gap-0.5">
              <span className={`text-[15px] leading-[1.45] font-medium ${pastDue ? "text-kit-danger" : "text-kit-text"}`}>{renewal.value}</span>
              <span className={rowSub}>{renewal.sub}</span>
            </span>
          ) : (
            <span className="text-[15px] leading-[1.45] text-kit-muted">—</span>
          )}
        </Fact>
        <Fact name="Cost per result" className="col-span-full">
          <span className="flex flex-wrap gap-x-4 gap-y-1 text-[14px] leading-[1.45] text-kit-muted">
            {cost("email", 5)}
            {cost("verify", 1)}
            {cost("search", 1)}
            {cost("phone", 40, "(Pro)")}
          </span>
          <span className={rowSub}>Misses are free. Bought credits never expire; Pro&apos;s monthly credits roll over one month.</span>
        </Fact>
      </div>

      {!canManage && <p className={`${divider} ${rowSub}`}>Only a workspace owner can change the plan or buy credits.</p>}

      {canManage && !pro && (
        <div className={`flex flex-col gap-2.5 ${divider}`}>
          <span className="text-[14px] leading-[1.45] text-kit-muted">
            Pro: {monthly} credits every month and unlimited mailboxes.
          </span>
          <span className="flex flex-wrap items-center gap-2.5">
            <form action={upgradeToPro} className="@max-[480px]:w-full">
              <input type="hidden" name="interval" value="month" />
              <Button type="submit" size="lg" variant={billing.prices.year ? "filled" : "primary"} full>
                Upgrade · ${billing.prices.month}/month
              </Button>
            </form>
            {billing.prices.year && (
              <form action={upgradeToPro} className="@max-[480px]:w-full">
                <input type="hidden" name="interval" value="year" />
                <Button type="submit" size="lg" variant="primary" full>
                  Upgrade yearly · ${billing.prices.year}/year
                </Button>
              </form>
            )}
          </span>
          {billing.prices.year && (
            <span className={rowSub}>Yearly works out at ${Math.round(billing.prices.year / 12)}/month, same monthly credits</span>
          )}
        </div>
      )}

      {canManage && (
        <form action={buyCredits} className={`flex flex-wrap items-end gap-2.5 ${divider}`}>
          <Select label="Top up any time, on any plan" name="packs" defaultValue="1" wrapClassName="@min-[420px]:!w-[297px]">
            {PACK_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {(n * billing.credit_pack).toLocaleString("en")} credits · {dollars(n * billing.credit_pack)}
              </option>
            ))}
          </Select>
          {/* One black button per section: on Free that's the upgrade, and after a failed payment, the way to the card. */}
          <Button type="submit" size="lg" variant={pro && !pastDue ? "primary" : "filled"}>
            Buy credits
          </Button>
        </form>
      )}
    </Section>
  );
}
