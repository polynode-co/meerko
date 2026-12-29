import { CircleCheck, TriangleAlert } from "lucide-react";
import type { Billing } from "@meerko/sdk";
import { buyCredits, manageBilling, upgradeToPro } from "@/app/app/actions";
import { band, rowSub, SectionHead } from "@/app/app/settings/parts";
import { Button } from "@/components/ui/button";
import { capsLabel, Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Select } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

// Credits are always $1 = 100. Pro's prices come from the API (core/billing.ts PRO_PRICES, as in stripe.tf).
const PACK_OPTIONS = [1, 5, 10, 25];
const dollars = (credits: number) => `$${(credits / 100).toLocaleString("en")}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });

const cell = "flex min-w-0 flex-col gap-2 bg-white px-[18px] py-3.5";
const figure = "font-head text-[26px] leading-[1.2] font-semibold tracking-[-0.8px] text-kit-text";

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
      {note && <span className="ml-1">{note}</span>}
    </span>
  );

  return (
    <section id="billing" className="scroll-mt-6">
      <SectionHead title="Plan & credits" note="shared by all your workspaces">
        {canManage && billing.has_customer && (
          <form action={manageBilling}>
            <Button type="submit" size="sm">
              Manage billing
            </Button>
          </form>
        )}
      </SectionHead>

      <div className="flex flex-col gap-2.5">
        {(paid === "pro" || paid === "credits") && (
          // Checkout returns before Stripe's webhook lands, so the balance may lag by a few seconds.
          <Notice tone="success">
            {paid === "pro" ? "Welcome to Pro. Your monthly credits" : "Payment received. Your credits"} are added as soon as Stripe confirms the payment, usually
            within seconds. Refresh if the balance hasn&apos;t changed yet.
          </Notice>
        )}
        {error && <Notice tone="error">{error}</Notice>}

        <Card className="@container">
          <div className="grid grid-cols-2 gap-px bg-kit-line @2xl:grid-cols-[190fr_150fr_200fr_380fr]">
            <div className={cell}>
              <span className={capsLabel}>Plan</span>
              <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className={figure}>{pro ? "Pro" : "Free"}</span>
                {pro && (
                  <Chip tone={pastDue ? "danger" : "success"} icon={pastDue ? TriangleAlert : CircleCheck}>
                    {pastDue ? "past due" : "active"}
                  </Chip>
                )}
              </span>
            </div>
            <div className={cell}>
              <span className={capsLabel}>Credits</span>
              <span className="flex flex-wrap items-baseline gap-x-1.5">
                <span className={figure}>{billing.balance.toLocaleString("en")}</span>
                <span className={rowSub}>left</span>
              </span>
            </div>
            <div className={`${cell} col-span-2 @2xl:col-span-1`}>
              <span className={capsLabel}>{renewal?.label ?? "Renews"}</span>
              {renewal ? (
                <span className="flex flex-col gap-1">
                  <span className={`text-[14px] leading-[1.45] font-medium ${pastDue ? "text-kit-danger" : "text-kit-text"}`}>{renewal.value}</span>
                  <span className={rowSub}>{renewal.sub}</span>
                </span>
              ) : (
                <span className="text-[14px] text-kit-muted">—</span>
              )}
            </div>
            <div className={`${cell} col-span-2 @2xl:col-span-1`}>
              <span className={capsLabel}>Cost per result</span>
              <span className="flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] leading-[1.45] text-kit-muted">
                {cost("email", 5)}
                {cost("verify", 1)}
                {cost("search", 1)}
                {cost("phone", 40, "(Pro)")}
              </span>
              <span className={rowSub}>Misses are free. Bought credits never expire; Pro&apos;s monthly credits roll over one month.</span>
            </div>
          </div>

          {/* The cells above have no line of their own at the bottom, so the bands here keep theirs clear of them. */}
          {!canManage && <p className={`${band} !mt-0 ${rowSub}`}>Only a workspace owner can change the plan or buy credits.</p>}

          {canManage && (
            <div className={`!mt-0 flex flex-col gap-4 !py-4 @2xl:flex-row @2xl:items-start @2xl:justify-between ${band}`}>
              {!pro && (
                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-[14px] leading-[1.45] text-kit-muted">
                    Pro: {monthly} credits every month and unlimited mailboxes.
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    <form action={upgradeToPro} className="max-sm:w-full">
                      <input type="hidden" name="interval" value="month" />
                      <Button type="submit" full>
                        Upgrade · ${billing.prices.month}/month
                      </Button>
                    </form>
                    {billing.prices.year && (
                      <form action={upgradeToPro} className="max-sm:w-full">
                        <input type="hidden" name="interval" value="year" />
                        <Button type="submit" variant="primary" full marked className="max-sm:!px-2">
                          <span>
                            Upgrade yearly ·{" "}
                            {billing.founding_offer ? (
                              <>
                                <s className="opacity-70">${billing.prices.year}</s> ${Math.round((billing.prices.year * (100 - billing.founding_offer.percent_off)) / 100)} the first year
                              </>
                            ) : (
                              <>${billing.prices.year}/year</>
                            )}
                          </span>
                        </Button>
                      </form>
                    )}
                  </span>
                  {billing.prices.year && (
                    <span className={rowSub}>
                      {billing.founding_offer
                        ? `founding offer: ${billing.founding_offer.percent_off}% off the first year · ${billing.founding_offer.left} of 50 left · until ${day(billing.founding_offer.until)}, then $${billing.prices.year}/year`
                        : `yearly works out at $${Math.round(billing.prices.year / 12)}/month, same monthly credits`}
                    </span>
                  )}
                </div>
              )}
              <form action={buyCredits} className="flex shrink-0 flex-col gap-1.5">
                <label htmlFor="packs" className="text-[14px] leading-[1.45] text-kit-muted">
                  Top up any time, on any plan
                </label>
                <span className="flex gap-2">
                  <Select id="packs" name="packs" defaultValue="1" wrapClassName="flex-1 sm:!w-[210px] sm:flex-none">
                    {PACK_OPTIONS.map((n) => (
                      <option key={n} value={n}>
                        {(n * billing.credit_pack).toLocaleString("en")} credits · {dollars(n * billing.credit_pack)}
                      </option>
                    ))}
                  </Select>
                  <Button type="submit">Buy credits</Button>
                </span>
              </form>
            </div>
          )}
        </Card>
      </div>
    </section>
  );
}
