import type { EnrichCost } from "@meerko/sdk";

// What looking up emails or phone numbers costs, in words. Every number comes from the API (POST /tables/:id/enrich/cost),
// which prices the call the way it charges for it.

/** How many leads one press of "Find emails" or "Find phones" looks up. */
export const PER_PRESS = 25;

const num = (n: number) => n.toLocaleString("en");
const credits = (n: number) => `${num(n)} ${n === 1 ? "credit" : "credits"}`;

/** "5 credits for each email found, plus 1 if it needs checking: 150 credits at most. Misses are free. You have 200." */
export function priceText({ prices, maxCredits, balance }: EnrichCost) {
  const { email = 0, email_verification: check = 0, phone = 0 } = prices;
  const each = [
    email > 0 && `${credits(email)} for each email found${check > 0 ? `, plus ${num(check)} if it needs checking` : ""}`,
    email === 0 && check > 0 && `${credits(check)} for each email checked`,
    phone > 0 && `${credits(phone)} for each phone number found`,
  ].filter(Boolean);
  // Checks are free only on the workspace's own Icypeas key, which is asked for the email first.
  const own = email > 0 && prices.email_verification === 0 ? " What your own key finds is free." : "";
  return `${each.join(", ")}: ${credits(maxCredits)} at most. Misses are free.${own} You have ${num(balance ?? 0)}.`;
}

/** What the balance is enough for, when it doesn't cover every lead; null when it does. */
export function shortText({ leads, leadsCovered = leads }: EnrichCost) {
  if (leadsCovered >= leads) return null;
  if (leadsCovered === 0) return "That isn't enough to look one up.";
  return `That is enough for ${num(leadsCovered)} of these ${num(leads)} leads, or more if some aren't found.`;
}
