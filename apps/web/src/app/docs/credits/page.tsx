import { KeyRound } from "lucide-react";
import { CodeBlock } from "@/components/site/code-block";
import { DocsShell, docsMetadata } from "@/components/site/docs-shell";
import { C, Callout, Fields, H2, L, Tool } from "@/components/site/prose";
import { docsSources } from "@/lib/sources";

export const metadata = docsMetadata("credits");

export default function Page() {
  return (
    <DocsShell
      slug="credits"
      lead={
        <p>
          On Meerko Cloud, lead search and email finding cost credits. Sending, replies, AI columns and everything else don&apos;t. Your
          first workspace starts with 200 free credits, and all your <L href="/docs/workspaces">workspaces</L> share one balance.
        </p>
      }
      toc={[
        ["costs", "What costs credits"],
        ["running-out", "Running out"],
        ["buying", "Buying credits"],
        ["own-key", "Use your own provider key"],
        ["firecrawl", "Find more emails with Firecrawl"],
        ["generect", "Missed emails and Generect"],
        ["phones", "Phone numbers"],
        ["self-hosted", "Self-hosted"],
      ]}
      tools={["get_workspace"]}
    >
      <H2 id="costs">What costs credits</H2>
      <Fields
        head={["Action", "Credits"]}
        rows={[
          ["Search result saved", "1 per result"],
          ["Email found", "5"],
          ["Email verified", "1"],
          ["Phone number found", "40, on Pro"],
          ["Counting search results", "Free"],
          ["Searches and lookups that find nothing", "Free"],
        ]}
      />
      <p>
        AI columns cost nothing because your own agent answers them. Plans and prices are on the <L href="/pricing">pricing page</L>. Check
        your balance with <Tool name="get_workspace" />, <C>pnpm meerko credits</C> or the dashboard&apos;s Connections.
      </p>

      <H2 id="running-out">Running out</H2>
      <p>
        A search saves as many results as your balance pays for. Email finding stops when credits run out and says so; the rows it
        didn&apos;t reach are picked up next time. The <C>find-leads</C> command checks your balance first and asks before spending more
        than 500.
      </p>
      <p>
        Finding emails or phone numbers tells you the cost first. In the dashboard, the button says how many leads it will look up, the
        price of each result and the most it can come to, then waits for your yes. Your agent asks with <Tool name="enrich_rows" /> and{" "}
        <C>cost_only</C>, and the CLI with <C>pnpm meerko enrich &lt;tableId&gt; --cost</C>. Asking is free.
      </p>

      <H2 id="buying">Buying credits</H2>
      <p>
        A workspace owner buys credits in <L href="/app/workspace#billing">Settings → Plan &amp; credits</L>, on any plan: packs of 1,000 credits for
        $10, paid with Stripe. Pro ($49 a month) adds 4,900 credits when you subscribe and each time it renews, lets you connect more than one mailbox, and lets you use your own provider keys with no credits charged. Bought and free
        credits never expire. Pro&apos;s monthly credits roll over one month, then lapse, and lapse when Pro ends; spending uses the credits that
        lapse soonest first. Switch between monthly and annual Pro, cancel, or change your card from Manage billing: a switch to annual
        applies at once (you pay the difference), a switch to monthly when the paid year ends.
      </p>
      <p>
        <Tool name="get_workspace" /> shows your agent the balance, so it can warn you before a large search, along with your plan
        and a <C>buy_url</C>: the link to the page where you buy more credits. When credits run low or out, your agent hands you that
        link; you buy them in the dashboard, never in the chat. The REST API&apos;s <C>GET /v1/credits</C> returns the same plan and{" "}
        <C>buy_url</C> for your own scripts. Self-hosted installs have nothing to buy, so they show no link.
      </p>
      <H2 id="own-key">Use your own provider key</H2>
      <Callout icon={KeyRound}>
        <p>
          Have an <L href={docsSources.icypeas.url}>Icypeas</L> account? On Pro, store its API key in your workspace and searches and
          email finding run on it, with no Meerko credits charged. On Free, Meerko Cloud runs on its own keys and your credits, and keys
          you saved earlier are paused until you upgrade. Self-hosted, your own keys are always free. Meerko checks the key with Icypeas before saving it, stores it encrypted and only
          ever shows its last 4 characters. Add it in <L href="/app/workspace#provider-keys">Settings → Provider keys</L>, or from the CLI:
        </p>
      </Callout>
      <CodeBlock title="bash" code="pnpm meerko keys set icypeas <key>" lines={[{ text: "$ pnpm meerko keys set icypeas <key>" }]} />

      <H2 id="firecrawl">Find more emails with Firecrawl</H2>
      <p>
        On Pro (or self-hosted), add a <L href={docsSources.firecrawl.url}>Firecrawl</L> key and email finding gets a second step: when Icypeas doesn&apos;t find
        someone&apos;s email, Meerko asks FullEnrich through Firecrawl Alexandria, which checks more sources. It runs on your Firecrawl
        credits (30 per email found; a miss is free), so what it finds costs no Meerko credits, and it keeps working when your Meerko
        credits run out. Rows need a LinkedIn URL, or a first and last name plus a domain or company.
      </p>
      <p>Add it in Settings the same way, or from the CLI:</p>
      <CodeBlock title="bash" code="pnpm meerko keys set firecrawl <key>" lines={[{ text: "$ pnpm meerko keys set firecrawl <key>" }]} />
      <p>
        Meerko checks the key with a free Firecrawl catalog search before saving it. FullEnrich asks you to accept its data terms in
        Firecrawl once; until you do, the step fails with a link to accept them. Its terms only allow marketing to work emails, which is
        all Meerko asks it for. Email verification still runs on Icypeas.
      </p>

      <H2 id="generect">Missed emails and Generect</H2>
      <p>
        Emails that Icypeas (and Firecrawl, if you added a key) didn&apos;t find get a last try on{" "}
        <L href={docsSources.generect.url}>Generect</L>, at the usual 5 credits per email found. On Pro or self-hosted, with your own
        Generect key, they run on your Generect balance instead, with no Meerko credits:
      </p>
      <CodeBlock title="bash" code="pnpm meerko keys set generect <key>" lines={[{ text: "$ pnpm meerko keys set generect <key>" }]} />

      <H2 id="phones">Phone numbers</H2>
      <p>
        Meerko finds phone numbers on <L href={docsSources.icypeas.url}>Icypeas</L>, from the row&apos;s LinkedIn profile URL, or its email
        when there&apos;s no profile. A row with neither is marked <C>missing_input</C>, and searched again once Meerko finds its email. A phone number costs 40
        credits, only when one is found, and only when you ask for phones: email finding never looks them up. On Meerko Cloud, phones
        are part of Pro, and with your <L href="#own-key">own Icypeas key</L> they cost no Meerko credits. Self-hosted, they run on your
        Icypeas key.
      </p>
      <p>
        Find phones from a table&apos;s Find phones button, <C>pnpm meerko enrich &lt;tableId&gt; --fields phone</C>, or ask your agent.
        Results land in the <C>phone</C> column (usually E.164, like <C>+14155550123</C>). <C>phone_type</C> is <C>unknown</C> for a number
        found (Icypeas doesn&apos;t say which kind it is), or <C>not_found</C>. <C>phone_verification</C> is <C>unverified</C>: Icypeas finds
        numbers but doesn&apos;t check that they work, so Meerko doesn&apos;t call them verified.
      </p>

      <H2 id="self-hosted">Self-hosted</H2>
      <p>
        Credits are off by default when you <L href="/docs/self-hosting">self-host</L>: everything runs on your own Icypeas key, and{" "}
        <Tool name="get_workspace" /> returns no balance.
      </p>
    </DocsShell>
  );
}
