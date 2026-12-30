"use client";

import { Coins, MailSearch, Phone } from "lucide-react";
import Link from "next/link";
import type { EnrichCost } from "@meerko/sdk";
import { Button, linkClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { PER_PRESS, priceText, shortText } from "@/lib/enrich-cost";

/** `inline`: in the middle of a sentence, where only the line under it says it's a link. */
export const BuyCredits = ({ inline = false }: { inline?: boolean }) => (
  <Link href="/app/workspace#billing" className={`${linkClass} ${inline ? "underline" : ""}`}>
    Buy more credits
  </Link>
);

/** Asked before a run that can spend credits: how many leads, the price of each result, and the most it can come to. */
export function SpendQuestion({ kind, cost, onConfirm, onCancel }: { kind: "emails" | "phones"; cost: EnrichCost; onConfirm: () => void; onCancel: () => void }) {
  const { leads, missingInput, remaining } = cost;
  const what = kind === "emails" ? "emails" : "phone numbers";
  const short = shortText(cost);
  const none = cost.leadsCovered === 0;
  return (
    <div onKeyDown={(e) => e.key === "Escape" && onCancel()}>
      <Notice
        icon={Coins}
        action={
          <span className="flex flex-wrap items-center gap-2">
            {!none && (
              <Button variant="primary" size="sm" icon={kind === "emails" ? <MailSearch aria-hidden /> : <Phone aria-hidden />} onClick={onConfirm}>
                Find {what}
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onCancel} autoFocus>
              {none ? "Close" : "Cancel"}
            </Button>
          </span>
        }
      >
        <span className="font-semibold">
          Look up {what} for {leads.toLocaleString("en")} {leads === 1 ? "lead" : "leads"}?
        </span>{" "}
        {priceText(cost)}{" "}
        {short && (
          <>
            <span className="font-semibold">{short}</span> {cost.buy_url && <BuyCredits inline />}{" "}
          </>
        )}
        <span className="text-kit-muted">
          {missingInput > 0 && `${missingInput.toLocaleString("en")} more ${missingInput === 1 ? "has" : "have"} no ${kind === "emails" ? "name or company" : "LinkedIn profile or email"} to search with, so ${missingInput === 1 ? "it's" : "they're"} skipped. `}
          {remaining > leads + missingInput && `${remaining.toLocaleString("en")} are waiting in this table, and each press takes ${PER_PRESS} at most.`}
        </span>
      </Notice>
    </div>
  );
}
