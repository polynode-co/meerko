// The landing pages for every AI client Meerko works with beyond the first four (lib/assistant-pages.ts): one page per
// client, at /<slug>, the way Antwork has one /automate/<client> hub per client. Same template (AssistantLanding), same
// rules: titled for the query people type, the setup on the page, a "Connect <client> to Meerko" button, and at least
// one fact true of that client and no other (`only`).
//
// Ordered by search demand for each page's main query (DataForSEO, US, Nov 2026; `queries` on each page). Every step
// is from the client's own docs, linked in `sources` and summed up, with the date it was read, in lib/sources.ts. Where a
// client's docs don't document OAuth, the page uses a Meerko API key instead, which /mcp accepts as a bearer token.
//
// Left out on purpose, with Antwork's list as the reference: Grok Bot (xAI's docs don't cover custom connectors in it;
// Antwork reaches it through its own catalog listing), Zapier (it isn't an MCP client for remote servers, and Meerko has
// no Zapier app), and Telegram and WhatsApp (Antwork's own chat bots; Meerko has none).

import { type AssistantPage, type Fact, crmFaq, priceFaq, sendingFaq, skillCount, toolCount } from "@/lib/assistant-kit";
import { CHATGPT_PLUGIN_URL } from "@/lib/chatgpt-plugin";
import { CLAUDE_PLUGIN_SHELL_COMMAND } from "@/lib/claude-plugin";
import { addToClaudeUrl, mcpUrl } from "@/lib/meerko";
import { docsSources } from "@/lib/sources";

const url = mcpUrl();

/** "Add to Cursor": the server's JSON, base64, as the Grok Build (formerly Cursor) docs describe install links. */
const CURSOR_INSTALL_URL = `cursor://anysphere.cursor-deeplink/mcp/install?name=meerko&config=${encodeURIComponent(btoa(JSON.stringify({ url })))}`;

/** goose's extension deeplink, from its docs. */
const GOOSE_INSTALL_URL = `goose://extension?${new URLSearchParams({
  url,
  type: "streamable_http",
  id: "meerko",
  name: "Meerko",
  description: "Find leads, verify emails and send sequences from your own mailbox",
})}`;

/**
 * VS Code's install link. The current docs describe the Add Server flow rather than this link; Antwork's "Add to VS
 * Code" button uses the same format and works, so the setup steps below stay on the documented flow.
 */
const VSCODE_INSTALL_URL = `vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name: "meerko", type: "http", url }))}`;

/** The header for clients whose docs only document headers. */
const BEARER = "Authorization: Bearer mk_…";

export type ClientSlug =
  | "n8n"
  | "claude-code"
  | "codex"
  | "cursor"
  | "gemini"
  | "openclaw"
  | "vscode"
  | "antigravity"
  | "gemini-cli"
  | "grok"
  | "lm-studio"
  | "goose"
  | "windsurf"
  | "hermes"
  | "cline"
  | "raycast"
  | "make"
  | "claude-duet"
  | "openai-dots"
  | "muse";

type Kind = "chat" | "code" | "workflow";

/** What differs from one client to the next; the rest of the page is built from it. */
interface Spec extends Omit<AssistantPage, "lede" | "chat" | "prompts" | "faq" | "slug"> {
  slug: ClientSlug;
  kind: Kind;
  /** How Meerko gets in, to open the lede: "Add Meerko as a remote MCP server". */
  via: string;
  window: string;
  /** Typed before each prompt, where the client needs it. */
  ask?: string;
  faq: [string, string][];
}

const signIn = "Continue with Google on Meerko's page and click Allow. Your Meerko account is made here if you don't have one.";

/** Prompts people type into a chat or a coding agent. */
function chatPrompts(name: string, ask = ""): AssistantPage["prompts"] {
  return [
    {
      group: "Find leads",
      query: `Lead generation in ${name}`,
      items: [
        `${ask}Read our website and set our ideal customer profile from it.`,
        `${ask}Find 30 heads of sales at B2B SaaS companies in Germany with 50 to 200 employees, and verify their work emails.`,
      ],
    },
    {
      group: "Send emails",
      query: `${name} and your Gmail or Outlook`,
      items: [`${ask}Connect my Gmail to Meerko.`, "Write a 3-step sequence for that table and show me a preview. Don't start it yet."],
    },
    {
      group: "Replies",
      query: `${name} reads the answers`,
      items: ["Go through this week's replies, label each one, and draft answers for the people who are interested.", "Show me the drafts waiting for me."],
    },
    {
      group: "Pipeline and CRM",
      query: `${name} as your CRM, or next to HubSpot`,
      items: ["Who replied this week, who booked a meeting, and what's waiting on me?", "Sync the contacted leads to HubSpot."],
    },
  ];
}

/** Tasks for an AI agent inside a workflow (n8n, Make), which runs on a trigger rather than in a chat. */
function workflowPrompts(name: string): AssistantPage["prompts"] {
  return [
    {
      group: "Find leads",
      query: `Lead generation in ${name}`,
      items: [
        "Find 25 heads of growth at Series A fintechs in the US, verify their work emails and add them to the table “Fintech growth”.",
        "For each company in this list, find the head of sales and verify their email.",
      ],
    },
    {
      group: "Send emails",
      query: `${name} and your Gmail or Outlook`,
      items: [
        "Enroll the new rows of “Fintech growth” in the sequence “Fintech intro”.",
        "Write a 3-step sequence for “Fintech growth” and leave it as a draft for me to review.",
      ],
    },
    {
      group: "Replies",
      query: "Every morning, on a schedule",
      items: ["Label yesterday's replies and draft answers for the interested ones. Don't send anything.", "List the drafts waiting for approval."],
    },
    {
      group: "Pipeline and CRM",
      query: `${name} next to HubSpot or Attio`,
      items: ["Summarise the pipeline: who replied, who booked, and what's waiting on me.", "Sync the contacted leads to HubSpot."],
    },
  ];
}

function page(s: Spec): AssistantPage {
  const { kind, via, window, ask, faq, ...rest } = s;
  const who = kind === "workflow" ? `the AI agent in your ${s.name} workflow` : s.name;
  return {
    ...rest,
    lede: `${via} and ${who} gets ${toolCount} tools for outbound: it finds the people you sell to, verifies their work emails, sends a sequence from your own Gmail or Outlook and drafts answers to every reply. You approve each email before it goes.`,
    chat: {
      window,
      prompt: `${ask ?? ""}Find 20 heads of growth at Series A fintechs in Spain and verify their emails.`,
      tools: ["Find people", "Find and verify emails"],
      reply: "Found 20 and verified 17 work emails. They're in a table called “Fintech growth, Spain”. Want a 3-step sequence for them?",
    },
    prompts: kind === "workflow" ? workflowPrompts(s.name) : chatPrompts(s.name, ask),
    faq: [...faq, crmFaq(s.name), sendingFaq(s.name), priceFaq(s.name)],
  };
}

const answerTail = `to find and verify leads, send sequences from your own Gmail, Google Workspace or Outlook inbox, detect replies and track the pipeline. By default each email waits for your approval before it goes.`;

/** For clients that take Meerko's OAuth sign-in. */
const oauthFact: Fact = {
  title: "No API key to paste",
  body: "Meerko's server signs you in with OAuth and registers the client on its own, so the URL is all you add.",
};

const apiKeyAlt = (name: string, header: string): AssistantPage["alt"] => ({
  title: "Rather use an API key?",
  body: `On a self-hosted server without Google sign-in, or in scripts, create a Meerko API key under Settings → API keys and send it as a header from ${name}: ${header}.`,
  link: { href: "/docs/api-keys", label: "API keys" },
});

const pages: Spec[] = [
  // ------------------------------------------------------------------------------------------------------------- n8n
  {
    slug: "n8n",
    kind: "workflow",
    name: "n8n",
    integration: "n8n",
    queries: `"n8n mcp" 1,600/mo (KD 26, falling from 2,900 in March), "n8n lead generation" 30, "n8n mcp client" 20, "n8n mcp client tool" 10 (DataForSEO, US, Nov 2026)`,
    title: "n8n MCP for Sales: Find Leads and Send Sequences from an n8n AI Agent | Meerko",
    description:
      "Connect Meerko to n8n's MCP Client Tool and your AI Agent node can find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft answers to replies.",
    h1: "n8n MCP for sales: find leads, send sequences and handle replies from an n8n workflow",
    via: "Add Meerko to an MCP Client Tool",
    cta: { label: "Connect n8n to Meerko →", href: "#setup" },
    question: "Can an n8n AI agent find leads and send cold emails?",
    answer: `Yes, with Meerko. n8n's MCP Client Tool connects the AI Agent node to Meerko's MCP server, which gives it ${toolCount} tools ${answerTail}`,
    only: [
      {
        title: "Signs in with OAuth2, no key needed",
        body: "n8n's MCP OAuth2 credential registers itself with Meerko (Register Client Automatically is on by default), then you sign in once.",
        source: docsSources.n8nMcpCredential,
      },
      {
        title: "Pick only the tools a workflow needs",
        body: "Tools to Include can be All, Selected or All Except, so a reply-triage workflow never sees the sending tools.",
        source: docsSources.n8nMcpTool,
      },
      {
        title: "Replies can start a workflow",
        body: "Meerko can call an n8n webhook when replies wait, signed, so a workflow drafts the answers without polling.",
      },
    ],
    setup: {
      title: "Connect Meerko to n8n in four steps",
      sub: "In an n8n workflow with an AI Agent node, on n8n Cloud or self-hosted.",
      steps: [
        { title: "Add the tool", body: "On your AI Agent node, add a tool and pick MCP Client Tool." },
        {
          title: "Paste the URL",
          body: "Paste Meerko's server URL as the endpoint. Where the node asks for Server Transport, choose HTTP Streamable.",
          copyUrl: true,
        },
        {
          title: "Sign in",
          body: `Set Authentication to MCP OAuth2 and create a credential with Register Client Automatically on, then connect. ${signIn}`,
        },
        { title: "Give it a task", body: "Choose the tools to include, then give the agent its task in plain language, for example from a schedule trigger." },
      ],
      after: "To call one tool as a regular step, without an agent, n8n has a separate MCP Client node with the same URL and credential.",
    },
    alt: apiKeyAlt("the node's Bearer authentication", BEARER),
    window: "N8N — AI AGENT",
    faq: [
      [
        "How do I connect an MCP server to n8n?",
        "Add an MCP Client Tool to your AI Agent node, paste Meerko's server URL as the endpoint with the HTTP Streamable transport, and choose MCP OAuth2 as the authentication. The credential registers n8n with Meerko on its own; you then sign in with Google and click Allow.",
      ],
      [
        "Can n8n send cold emails from Gmail?",
        "Through Meerko, yes: the agent starts sequences that send from your own Gmail, Google Workspace or Outlook inbox, inside a daily limit you set (50 by default), with follow-ups in the same thread that stop when someone replies.",
      ],
    ],
    sources: [docsSources.n8nMcpTool, docsSources.n8nMcpCredential],
    docs: "/docs/mcp-clients#values",
  },

  // ----------------------------------------------------------------------------------------------------- Claude Code
  {
    slug: "claude-code",
    kind: "code",
    name: "Claude Code",
    integration: "claude-code",
    queries: `"claude code mcp" 1,600/mo (KD 1, falling from 3,600 in March), "claude code mcp server" 720 (KD 11) (DataForSEO, US, Nov 2026); "claude code for sales" is /guides/claude-code-for-sales`,
    title: "Claude Code MCP for Sales: Find Leads and Send Sequences from Your Terminal | Meerko",
    description: `Add Meerko's MCP server to Claude Code with one command: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft reply answers. Plus a plugin with ${skillCount} skills.`,
    h1: "Claude Code MCP for sales: find leads, send sequences and answer replies from your terminal",
    via: "Add Meerko with one command",
    cta: { label: "Connect Claude Code to Meerko →", href: "#setup" },
    question: "Can Claude Code do sales outreach?",
    answer: `Yes, with Meerko's MCP server. One claude mcp add command gives Claude Code ${toolCount} tools ${answerTail}`,
    only: [
      {
        title: `A plugin with ${skillCount} skills`,
        body: "The Meerko plugin adds the same server plus one skill per workflow, like /meerko:find-leads.",
        source: docsSources.claudeCodePlugins,
      },
      {
        title: "Replies can wake a routine",
        body: "When replies arrive, Meerko can start your Claude Code routine so the drafts are ready when you look. The routine can draft, never send.",
      },
      { title: "Same account as Claude", body: "Connect Claude on the web too and both see the same leads, sequences and replies." },
    ],
    setup: {
      title: "Connect Meerko to Claude Code in three steps",
      sub: "In any terminal with Claude Code installed.",
      steps: [
        {
          title: "Add the server",
          body: "--scope user makes Meerko available in every project, not just this one.",
          command: "claude mcp add --transport http --scope user meerko {url}",
        },
        { title: "Sign in", body: `In Claude Code, run /mcp, pick meerko and choose to authenticate. ${signIn}` },
        { title: "Ask", body: "Ask in plain language, or use a Meerko command: Claude Code lists them as /mcp__meerko__…" },
      ],
    },
    alt: {
      title: "Or install the plugin",
      body: `The same server plus ${skillCount} skills that Claude Code picks on its own when you ask for one of them.`,
      command: CLAUDE_PLUGIN_SHELL_COMMAND,
      link: { href: "/docs/claude-code", label: "Claude Code setup" },
    },
    window: "CLAUDE CODE — ~/sales",
    faq: [
      [
        "How do I add an MCP server to Claude Code?",
        "Run claude mcp add --transport http --scope user meerko with the server URL from this page, then run /mcp in Claude Code, pick meerko and authenticate in your browser. No API key needed.",
      ],
      [
        "Can a Claude Code routine answer replies on its own?",
        "It can draft them. Meerko starts your routine when replies arrive, and the routine writes drafts that wait for your approval; it can't send.",
      ],
    ],
    sources: [docsSources.claudeCodeMcp, docsSources.claudeCodePlugins],
    guide: { href: "/guides/claude-code-for-sales", label: "Claude Code for sales" },
    docs: "/docs/claude-code",
  },

  // ----------------------------------------------------------------------------------------------------------- Codex
  {
    slug: "codex",
    kind: "code",
    name: "Codex",
    integration: "codex",
    queries: `"codex mcp" 1,300/mo (KD 5), "codex mcp server" 480 (DataForSEO, US, Nov 2026)`,
    title: "Codex MCP for Sales: Find Leads and Send Sequences from OpenAI Codex | Meerko",
    description:
      "Add Meerko's MCP server to OpenAI Codex: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft answers to replies, from the Codex CLI, app or IDE extension.",
    h1: "Codex MCP for sales: find leads, send sequences and answer replies from OpenAI Codex",
    via: "Add Meerko as a remote MCP server",
    cta: { label: "Connect Codex to Meerko →", href: "#setup" },
    question: "Can OpenAI Codex use an MCP server for sales?",
    answer: `Yes. Codex adds remote MCP servers by URL and signs in with OAuth. Add Meerko's and Codex gets ${toolCount} tools ${answerTail}`,
    only: [
      {
        title: "One config for CLI, app and IDE",
        body: "Codex keeps MCP servers in ~/.codex/config.toml, so the server you add in the terminal is there in the other two.",
        source: docsSources.codexMcp,
      },
      { title: "Sign in from the terminal", body: "codex mcp login opens Meerko in your browser. Nothing to paste back.", source: docsSources.codexMcp },
    ],
    setup: {
      title: "Connect Meerko to Codex in three steps",
      sub: "In a terminal with the Codex CLI.",
      steps: [
        { title: "Add the server", body: "This records Meerko in ~/.codex/config.toml.", command: "codex mcp add meerko --url {url}" },
        { title: "Sign in", body: `This opens your browser. ${signIn}`, command: "codex mcp login meerko" },
        { title: "Ask", body: "Start codex and ask in plain language." },
      ],
    },
    alt: {
      title: "Rather edit the config?",
      body: "Add these two lines to ~/.codex/config.toml, then run codex mcp login meerko. With an API key instead, set bearer_token_env_var to the name of a variable holding it.",
      command: `[mcp_servers.meerko] url = "{url}"`,
      link: { href: "/docs/codex-cursor#codex", label: "Codex setup" },
    },
    window: "CODEX — ~/sales",
    faq: [
      [
        "How do I add an MCP server to Codex?",
        "Run codex mcp add meerko --url with the server URL from this page, then codex mcp login meerko to sign in with your browser. The CLI, the Codex app and the IDE extension all read the same config.",
      ],
    ],
    sources: [docsSources.codexMcp],
    docs: "/docs/codex-cursor#codex",
  },

  // ---------------------------------------------------------------------------------------------------------- Cursor
  {
    slug: "cursor",
    kind: "code",
    name: "Cursor",
    integration: "cursor",
    queries: `"cursor mcp" 1,000/mo (KD 13, falling from 2,400 in March), "cursor mcp server" 480 (KD 30), "cursor for sales" 10 (DataForSEO, US, Nov 2026)`,
    title: "Cursor MCP for Sales: Find Leads and Send Sequences from Cursor (Grok Build) | Meerko",
    description:
      "Add Meerko's MCP server to Cursor, now Grok Build, in one click: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft answers to replies from the agent.",
    h1: "Cursor MCP for sales: find leads, send sequences and answer replies from Cursor",
    via: "Add Meerko in one click",
    cta: { label: "Connect Cursor to Meerko →", href: CURSOR_INSTALL_URL },
    question: "How do I add an MCP server to Cursor?",
    answer: `Click Connect Cursor to Meerko on this page, or add Meerko's URL to ~/.cursor/mcp.json. Cursor, now called Grok Build, signs in with OAuth and gets ${toolCount} tools ${answerTail}`,
    only: [
      {
        title: "Cursor is now Grok Build",
        body: "Same app, same ~/.cursor/mcp.json: xAI renamed it, and its docs moved to docs.grok.com.",
        source: docsSources.cursorRename,
      },
      { title: "A one-click install link", body: "The button above opens Cursor with Meerko filled in. Confirm and sign in.", source: docsSources.cursorInstallLinks },
      oauthFact,
    ],
    setup: {
      title: "Connect Meerko to Cursor in three steps",
      sub: "In Cursor (Grok Build) on your computer.",
      steps: [
        {
          title: "Add Meerko",
          body: "Click the button: Cursor opens and asks you to confirm. Or add this to ~/.cursor/mcp.json for every project, or .cursor/mcp.json for one.",
          command: `{ "mcpServers": { "meerko": { "url": "{url}" } } }`,
          link: { href: CURSOR_INSTALL_URL, label: "Add to Cursor" },
        },
        { title: "Sign in", body: `Cursor registers itself with Meerko and asks you to sign in. ${signIn}` },
        { title: "Ask", body: "Ask the agent in plain language. Turn Meerko on or off from Customize in the sidebar." },
      ],
    },
    alt: apiKeyAlt("Cursor, with a headers object next to url", BEARER),
    window: "CURSOR — AGENT",
    faq: [
      [
        "Is Cursor now Grok Build?",
        "Yes. cursor.com says Cursor is now Grok Build, and its docs moved to docs.grok.com/build. MCP servers are set up the same way, in ~/.cursor/mcp.json or a project's .cursor/mcp.json.",
      ],
      [
        "Does Cursor's agent need an API key for Meerko?",
        "No. Cursor supports OAuth for MCP servers and registers itself with Meerko, so you sign in with Google instead. An API key in a headers object also works, for self-hosted servers without Google sign-in.",
      ],
    ],
    sources: [docsSources.cursorMcp, docsSources.cursorInstallLinks, docsSources.cursorRename],
    docs: "/docs/codex-cursor#cursor",
  },

  // ------------------------------------------------------------------------------------------------------ Gemini app
  {
    slug: "gemini",
    kind: "chat",
    name: "Gemini",
    integration: "gemini",
    queries: `"gemini mcp" 1,000/mo (KD 22, rising), "gemini connectors" 210 (KD 7, 590 in Oct) (DataForSEO, US, Nov 2026)`,
    title: "Gemini MCP Custom App for Sales: Find Leads and Send Sequences | Meerko",
    description:
      "Connect Meerko to the Gemini app as a custom app by its MCP server URL: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and answer replies.",
    h1: "Gemini custom apps for sales: find leads, send sequences and follow up from Gemini",
    via: "Add Meerko as a custom app",
    ask: "@Meerko ",
    cta: { label: "Connect Gemini to Meerko →", href: "https://gemini.google.com" },
    question: "Can Gemini connect to an MCP server?",
    answer: `Yes. The Gemini app adds MCP servers as custom apps at gemini.google.com. Add Meerko's URL and Gemini gets ${toolCount} tools ${answerTail}`,
    only: [
      {
        title: "Call it with @",
        body: "Type @ in a Gemini prompt and pick Meerko to make sure Gemini uses it.",
        source: docsSources.geminiCustomApps,
      },
      {
        title: "Add on the web, use on your phone",
        body: "Custom apps are added at gemini.google.com and then work in Gemini's mobile apps too.",
        source: docsSources.geminiCustomApps,
      },
      oauthFact,
    ],
    setup: {
      title: "Connect Meerko to Gemini in four steps",
      sub: "Google says custom apps need a personal Google account, age 18 or over, in the US, in English, with History on.",
      steps: [
        {
          title: "Open Connected Apps",
          body: "At gemini.google.com, click Settings at the bottom, then Connected Apps. Under Custom apps, click Add a custom app.",
          link: { href: "https://gemini.google.com", label: "Open Gemini" },
        },
        { title: "Paste the URL", body: "Paste the server URL and click Next. Leave Advanced features alone: Meerko registers Gemini on its own.", copyUrl: true },
        { title: "Sign in", body: `Follow the on-screen sign-in. ${signIn}` },
        { title: "Ask", body: "In a chat, type @, pick Meerko and ask in plain language." },
      ],
      after: "To disconnect, open Connected Apps, then More details on Meerko, and choose Disconnect or Remove app.",
    },
    alt: {
      title: "Working in a terminal?",
      body: "Google's command-line agents connect too: Antigravity CLI for personal Google accounts, Gemini CLI for API key and Code Assist users.",
      link: { href: "/antigravity", label: "Antigravity CLI" },
    },
    window: "GEMINI — NEW CHAT",
    faq: [
      [
        "How do I add a custom MCP app to Gemini?",
        "At gemini.google.com, open Settings, then Connected Apps, and under Custom apps click Add a custom app. Paste Meerko's server URL, click Next and follow the sign-in. Then type @ in a chat and pick Meerko.",
      ],
      [
        "Who can add custom apps to Gemini?",
        "Google's help page says you need to be 18 or over and in the US, signed in with a personal Google account (not work or school), with History on, in English. You can only add one in the web app.",
      ],
    ],
    sources: [docsSources.geminiCustomApps],
    docs: "/docs/mcp-clients#values",
  },

  // -------------------------------------------------------------------------------------------------------- OpenClaw
  {
    slug: "openclaw",
    kind: "chat",
    name: "OpenClaw",
    integration: "openclaw",
    queries: `"openclaw mcp" 480/mo (KD 7, down from 2,400 in March), "openclaw mcporter" 90; the brand, "openclaw", 301,000 (KD 90) (DataForSEO, US, Nov 2026)`,
    title: "OpenClaw MCP for Sales: Find Leads and Send Sequences from OpenClaw | Meerko",
    description:
      "Add Meerko's MCP server to OpenClaw with openclaw mcp add: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft answers to replies.",
    h1: "OpenClaw MCP for sales: find leads, send sequences and answer replies from OpenClaw",
    via: "Add Meerko with openclaw mcp add",
    cta: { label: "Connect OpenClaw to Meerko →", href: "#setup" },
    question: "Can OpenClaw do sales outreach?",
    answer: `Yes, with Meerko's MCP server. openclaw mcp add connects it, and your OpenClaw agent gets ${toolCount} tools ${answerTail}`,
    only: [
      {
        title: "Only the tools you include",
        body: "openclaw mcp add takes --include, so an agent can get Meerko's read and draft tools without the sending ones.",
        source: docsSources.openclawMcp,
      },
      { title: "Check it with doctor", body: "openclaw mcp doctor meerko --probe tells you if the server and sign-in work.", source: docsSources.openclawMcp },
    ],
    setup: {
      title: "Connect Meerko to OpenClaw in three steps",
      sub: "In a terminal on the machine where OpenClaw runs.",
      steps: [
        { title: "Add the server", body: "Saved under mcp.servers in OpenClaw's config.", command: "openclaw mcp add meerko --url {url} --transport streamable-http" },
        { title: "Sign in", body: `This opens Meerko's sign-in. ${signIn}`, command: "openclaw mcp login meerko" },
        { title: "Ask", body: "Message your OpenClaw agent in plain language, from wherever you talk to it." },
      ],
    },
    alt: apiKeyAlt("OpenClaw", BEARER),
    window: "OPENCLAW — CHAT",
    faq: [
      [
        "How do I add an MCP server to OpenClaw?",
        "Run openclaw mcp add meerko --url with the server URL from this page and --transport streamable-http, then openclaw mcp login meerko to sign in. openclaw mcp doctor meerko --probe checks it.",
      ],
      [
        "Do I need mcporter?",
        "No. OpenClaw has its own openclaw mcp commands. Its docs say servers you add with mcporter live in a separate registry that openclaw mcp doesn't list.",
      ],
    ],
    sources: [docsSources.openclawMcp],
    docs: "/docs/mcp-clients#values",
  },

  // --------------------------------------------------------------------------------------------------------- VS Code
  {
    slug: "vscode",
    kind: "code",
    name: "VS Code",
    integration: "vscode",
    queries: `"copilot mcp" 720/mo (KD 26, rising), "vscode mcp" 480 (KD 32), "vs code mcp server" 480 (KD 22), "github copilot mcp" 320 (DataForSEO, US, Nov 2026)`,
    title: "VS Code MCP Server for Sales: Find Leads and Send Sequences from Copilot | Meerko",
    description:
      "Add Meerko's MCP server to VS Code and GitHub Copilot: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft answers to replies from Copilot chat.",
    h1: "VS Code MCP for sales: find leads, send sequences and answer replies from Copilot",
    via: "Add Meerko as an HTTP server",
    cta: { label: "Connect VS Code to Meerko →", href: VSCODE_INSTALL_URL },
    question: "Can GitHub Copilot in VS Code use an MCP server for sales?",
    answer: `Yes. VS Code adds remote MCP servers over HTTP for Copilot, and completes the sign-in when the server asks for it. Add Meerko's and Copilot gets ${toolCount} tools ${answerTail}`,
    only: [
      {
        title: "Once for every workspace",
        body: "Add Meerko to your global Copilot configuration and it's there in every folder you open.",
        source: docsSources.vscodeMcp,
      },
      oauthFact,
    ],
    setup: {
      title: "Connect Meerko to VS Code in four steps",
      sub: "In VS Code with GitHub Copilot and AI features on.",
      steps: [
        {
          title: "Add a server",
          body: "Run Chat: Open Customizations, select MCP Servers, then Add Server (+). Or run MCP: Add Server from the Command Palette.",
          link: { href: VSCODE_INSTALL_URL, label: "Or install in one click" },
        },
        { title: "Paste the URL", body: "Choose HTTP (HTTP or Server-Sent Events), paste the server URL and name it meerko. Choose Global to have it everywhere.", copyUrl: true },
        { title: "Sign in", body: `Complete the authorization when VS Code prompts you, or use Authenticate in the server's actions. ${signIn}` },
        { title: "Ask", body: "In Copilot chat, ask in plain language." },
      ],
    },
    alt: apiKeyAlt("VS Code", BEARER),
    window: "VS CODE — COPILOT CHAT",
    faq: [
      [
        "How do I add an MCP server in VS Code?",
        "Run Chat: Open Customizations, select MCP Servers and Add Server, choose HTTP and paste Meerko's server URL. Or run MCP: Add Server from the Command Palette. Then authorize when prompted.",
      ],
    ],
    sources: [docsSources.vscodeMcp],
    docs: "/docs/mcp-clients#values",
  },

  // ----------------------------------------------------------------------------------------------------- Antigravity
  {
    slug: "antigravity",
    kind: "code",
    name: "Antigravity",
    integration: "antigravity",
    queries: `"antigravity mcp" 390/mo (KD 15) (DataForSEO, US, Nov 2026)`,
    title: "Antigravity MCP for Sales: Find Leads and Send Sequences from Antigravity CLI | Meerko",
    description:
      "Add Meerko's MCP server to Google's Antigravity CLI with agy mcp add: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft answers to replies.",
    h1: "Antigravity MCP for sales: find leads, send sequences and answer replies from agy",
    via: "Add Meerko with agy mcp add",
    cta: { label: "Connect Antigravity to Meerko →", href: "#setup" },
    question: "How do I add an MCP server to Antigravity CLI?",
    answer: `Run agy mcp add with the server's name and URL, then authenticate it from /mcp. Add Meerko's and Antigravity gets ${toolCount} tools ${answerTail}`,
    only: [
      {
        title: "The CLI after Gemini CLI",
        body: "Google replaced Gemini CLI with Antigravity CLI for its unpaid tier and Google One users on 18 June 2026.",
        source: docsSources.geminiMcp,
      },
      {
        title: "Automatic sign-in",
        body: "Antigravity does OAuth on its own for servers with dynamic client registration, like Meerko's.",
        source: docsSources.antigravityMcp,
      },
    ],
    setup: {
      title: "Connect Meerko to Antigravity in three steps",
      sub: "In a terminal with Antigravity CLI (agy).",
      steps: [
        { title: "Add the server", body: "It goes in ~/.gemini/config/mcp_config.json. The URL tells agy it's an HTTP server.", command: "agy mcp add meerko {url}" },
        {
          title: "Authenticate",
          body: `Start agy and type /mcp. Meerko shows Auth Needed: select it, press Enter and choose Authenticate. ${signIn} If agy asks for a code, paste the one the browser shows.`,
        },
        { title: "Ask", body: "Ask in plain language." },
      ],
    },
    alt: {
      title: "Still on Gemini CLI?",
      body: "With an API key, Vertex AI or Code Assist, Gemini CLI still runs, and Meerko connects to it the same way.",
      link: { href: "/gemini-cli", label: "Gemini CLI" },
    },
    window: "AGY — ~/sales",
    faq: [
      [
        "Is Antigravity CLI the new Gemini CLI?",
        "For Google's unpaid tier and Google One users, yes: Gemini CLI's docs say it was replaced by Antigravity CLI on 18 June 2026. Gemini CLI still serves other users.",
      ],
    ],
    sources: [docsSources.antigravityMcp, docsSources.geminiMcp],
    docs: "/docs/mcp-clients#values",
  },

  // ------------------------------------------------------------------------------------------------------ Gemini CLI
  {
    slug: "gemini-cli",
    kind: "code",
    name: "Gemini CLI",
    integration: "gemini-cli",
    queries: `"gemini cli mcp" 260/mo (KD 40, falling since Antigravity CLI replaced it for many users) (DataForSEO, US, Nov 2026)`,
    title: "Gemini CLI MCP for Sales: Find Leads and Send Sequences from Gemini CLI | Meerko",
    description:
      "Add Meerko's MCP server to Gemini CLI with gemini mcp add: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft answers to replies.",
    h1: "Gemini CLI MCP for sales: find leads, send sequences and answer replies from your terminal",
    via: "Add Meerko with gemini mcp add",
    cta: { label: "Connect Gemini CLI to Meerko →", href: "#setup" },
    question: "How do I add an MCP server to Gemini CLI?",
    answer: `Run gemini mcp add with the HTTP transport, then /mcp auth inside Gemini CLI to sign in. Add Meerko's and Gemini CLI gets ${toolCount} tools ${answerTail}`,
    only: [
      { title: "Sign in with /mcp auth", body: "Gemini CLI signs in to Meerko from its own prompt and renews the sign-in when you run it again.", source: docsSources.geminiMcp },
      { title: "Needs a local browser", body: "The sign-in returns to localhost, so run it on your own machine, not over SSH.", source: docsSources.geminiMcp },
    ],
    setup: {
      title: "Connect Meerko to Gemini CLI in three steps",
      sub: "For Gemini CLI users with an API key, Vertex AI or Code Assist. On the unpaid tier or Google One, use Antigravity CLI.",
      steps: [
        { title: "Add the server", body: "--scope user makes Meerko available in every folder.", command: "gemini mcp add --scope user --transport http meerko {url}" },
        { title: "Sign in", body: `Start gemini and run /mcp auth meerko. ${signIn}` },
        { title: "Ask", body: "Ask in plain language." },
      ],
    },
    alt: {
      title: "On the unpaid tier or Google One?",
      body: "Gemini CLI was replaced by Antigravity CLI for you on 18 June 2026. Add Meerko there with agy mcp add.",
      link: { href: "/antigravity", label: "Antigravity CLI" },
    },
    window: "GEMINI CLI — ~/sales",
    faq: [
      [
        "Does Gemini CLI support remote MCP servers with OAuth?",
        "Yes. Add them with gemini mcp add --transport http, then run /mcp auth with the server's name. Tokens are stored in ~/.gemini/mcp-oauth-tokens.json.",
      ],
    ],
    sources: [docsSources.geminiMcp],
    docs: "/docs/mcp-clients#gemini",
  },

  // ------------------------------------------------------------------------------------------------------------ Grok
  {
    slug: "grok",
    kind: "chat",
    name: "Grok",
    integration: "grok",
    queries: `"grok connectors" 260/mo (KD 14, 480 in Oct), "grok mcp" 170 (KD 47, rising) (DataForSEO, US, Nov 2026)`,
    title: "Grok Connectors for Sales: Add Meerko as a Custom MCP Connector | Meerko",
    description:
      "Add Meerko to Grok as a custom connector at grok.com/connectors: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and answer replies from a Grok chat.",
    h1: "Grok connectors for sales: find leads, send sequences and follow up from Grok",
    via: "Add Meerko as a custom connector",
    cta: { label: "Connect Grok to Meerko →", href: "https://grok.com/connectors" },
    question: "Can Grok connect to an MCP server?",
    answer: `Yes. Grok adds remote MCP servers as custom connectors at grok.com/connectors. Add Meerko's URL and Grok gets ${toolCount} tools ${answerTail}`,
    only: [
      { title: "For every Grok user", body: "xAI says connectors are available to all Grok users.", source: docsSources.grokConnectors },
      {
        title: "Reachable from the internet",
        body: "Grok only connects to public servers. Meerko Cloud's is; a self-hosted one needs a public address.",
        source: docsSources.grokConnectors,
      },
    ],
    setup: {
      title: "Connect Meerko to Grok in four steps",
      sub: "At grok.com. On Grok Business and Enterprise, a team admin provisions connectors first.",
      steps: [
        { title: "Open Connectors", body: "Go to grok.com/connectors, click New Connector, then select Custom.", link: { href: "https://grok.com/connectors", label: "Open Grok" } },
        { title: "Paste the URL", body: "Enter the server URL as the MCP server URL.", copyUrl: true },
        { title: "Sign in", body: `Complete the authentication Grok asks for. ${signIn}` },
        { title: "Ask", body: "Grok finds Meerko's tools and uses them in your chats. Ask in plain language." },
      ],
    },
    alt: apiKeyAlt("Grok", BEARER),
    window: "GROK — NEW CHAT",
    faq: [
      [
        "How do I add a custom connector to Grok?",
        "Go to grok.com/connectors, click New Connector, select Custom, enter Meerko's MCP server URL and complete the sign-in. Grok then discovers Meerko's tools and makes them available in your conversations.",
      ],
    ],
    sources: [docsSources.grokConnectors],
    guide: { href: "/guides/grok-connectors", label: "Grok connectors, explained" },
    docs: "/docs/mcp-clients#values",
  },

  // ----------------------------------------------------------------------------------------------------- LM Studio
  {
    slug: "lm-studio",
    kind: "chat",
    name: "LM Studio",
    integration: "lm-studio",
    queries: `"lm studio mcp" 170/mo (KD 19), "lm studio mcp server" 70 (KD 4) (DataForSEO, US, Nov 2026)`,
    title: "LM Studio MCP for Sales: Find Leads and Send Sequences with a Local Model | Meerko",
    description:
      "Add Meerko's MCP server to LM Studio's mcp.json and a model on your own machine can find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft reply answers.",
    h1: "LM Studio MCP for sales: find leads and send sequences from a local model",
    via: "Add Meerko to mcp.json",
    cta: { label: "Connect LM Studio to Meerko →", href: "#setup" },
    question: "Can a local model in LM Studio do sales outreach?",
    answer: `Yes, with Meerko. LM Studio connects to remote MCP servers, so a model running on your machine gets Meerko's ${toolCount} tools ${answerTail}`,
    only: [
      { title: "Your model, on your machine", body: "The model runs locally; only the tool calls go to Meerko's server.", source: docsSources.lmstudioMcp },
      {
        title: "Connects with an API key",
        body: "LM Studio's docs show remote servers with a headers object, so Meerko connects with an API key in it.",
        source: docsSources.lmstudioMcp,
      },
    ],
    setup: {
      title: "Connect Meerko to LM Studio in four steps",
      sub: "In LM Studio 0.3.17 or later, which added remote MCP servers.",
      steps: [
        { title: "Create a key", body: "In Meerko, open Settings → API keys and create one. It starts with mk_ and is shown once.", link: { href: "/app/workspace#api-keys", label: "API keys" } },
        { title: "Open mcp.json", body: "In LM Studio's right-hand sidebar, switch to the Program tab and click Install, then Edit mcp.json." },
        {
          title: "Add Meerko",
          body: "Inside mcpServers, add this entry with your key in place of mk_…, and save.",
          command: `"meerko": { "url": "{url}", "headers": { "Authorization": "Bearer mk_…" } }`,
        },
        { title: "Ask", body: "Load a model that supports tool use and ask in plain language." },
      ],
    },
    alt: {
      title: "Keep the key safe",
      body: "The key can use everything in its workspace. Revoke it under Settings → API keys if it leaks, and make a new one.",
      link: { href: "/docs/api-keys", label: "API keys" },
    },
    window: "LM STUDIO — CHAT",
    faq: [
      [
        "How do I add a remote MCP server to LM Studio?",
        "Open the Program tab in the right-hand sidebar, click Install, then Edit mcp.json, and add an entry with a url (and headers, if the server needs them) inside mcpServers. LM Studio follows Cursor's mcp.json notation.",
      ],
      [
        "Which model should I use?",
        "One that supports tool use. Meerko's tools are the same whatever the model; a smaller model may need shorter, more direct requests.",
      ],
    ],
    sources: [docsSources.lmstudioMcp],
    docs: "/docs/api-keys",
  },

  // ----------------------------------------------------------------------------------------------------------- goose
  {
    slug: "goose",
    kind: "code",
    name: "goose",
    integration: "goose",
    queries: `"goose mcp" 140/mo (KD 27), "goose mcp server" 10 (DataForSEO, US, Nov 2026)`,
    title: "goose MCP for Sales: Add Meerko as a goose Extension | Meerko",
    description:
      "Add Meerko to goose as a remote extension in one click: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft answers to replies.",
    h1: "goose MCP for sales: find leads, send sequences and answer replies from goose",
    via: "Add Meerko as a remote extension",
    cta: { label: "Connect goose to Meerko →", href: GOOSE_INSTALL_URL },
    question: "Can goose connect to a remote MCP server?",
    answer: `Yes. goose adds remote MCP servers as Streamable HTTP extensions and signs in with OAuth. Add Meerko's and goose gets ${toolCount} tools ${answerTail}`,
    only: [
      { title: "A one-click deeplink", body: "goose installs extensions from a goose:// link: the button above has Meerko's URL in it.", source: docsSources.gooseExtensions },
      oauthFact,
    ],
    setup: {
      title: "Connect Meerko to goose in three steps",
      sub: "In goose Desktop or the goose CLI.",
      steps: [
        { title: "Add the extension", body: "Click the button to open goose with Meerko filled in. In the CLI, run goose configure, choose Add Extension, then Remote Extension (Streamable HTTP), and paste the URL.", copyUrl: true },
        { title: "Sign in", body: `goose registers itself with Meerko and opens the sign-in. ${signIn}` },
        { title: "Ask", body: "Ask in plain language." },
      ],
    },
    alt: {
      title: "Just for one session?",
      body: "Start goose with Meerko for this session only.",
      command: `goose session --with-streamable-http-extension "{url}"`,
      link: { href: "/docs/mcp-clients#values", label: "Any MCP client" },
    },
    window: "GOOSE — NEW SESSION",
    faq: [
      [
        "How do I add a remote extension to goose?",
        "Run goose configure, choose Add Extension, then Remote Extension (Streamable HTTP), and follow the prompts with Meerko's URL. Or use the goose:// link on this page. goose gets its OAuth client ID from Meerko on its own.",
      ],
    ],
    sources: [docsSources.gooseExtensions],
    docs: "/docs/mcp-clients#values",
  },

  // ------------------------------------------------------------------------------------------------- Windsurf/Devin
  {
    slug: "windsurf",
    kind: "code",
    name: "Windsurf",
    integration: "windsurf",
    queries: `"windsurf mcp" 110/mo (KD 23, falling), "windsurf mcp server" 10 (DataForSEO, US, Nov 2026)`,
    title: "Windsurf MCP for Sales: Add Meerko to Windsurf (Devin Desktop) | Meerko",
    description:
      "Add Meerko's MCP server to Windsurf, now Devin Desktop: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft answers to replies.",
    h1: "Windsurf MCP for sales: find leads, send sequences and answer replies from Devin Desktop",
    via: "Add Meerko to your MCP config",
    cta: { label: "Connect Windsurf to Meerko →", href: "#setup" },
    question: "How do I add an MCP server to Windsurf?",
    answer: `Windsurf is now Devin Desktop: add the server to ~/.config/devin/mcp_config.json, or with devin mcp add. Add Meerko's and it gets ${toolCount} tools ${answerTail}`,
    only: [
      { title: "Windsurf is now Devin Desktop", body: "Cognition renamed it; MCP servers now live in Devin's config files.", source: docsSources.windsurfRename },
      { title: "OAuth on first use", body: "Devin Desktop prompts you to sign in the first time it uses Meerko.", source: docsSources.devinMcp },
    ],
    setup: {
      title: "Connect Meerko to Windsurf in three steps",
      sub: "In Devin Desktop, formerly Windsurf.",
      steps: [
        {
          title: "Add the server",
          body: "Add Meerko under mcpServers in ~/.config/devin/mcp_config.json (%APPDATA%\\devin\\mcp_config.json on Windows). Or run devin mcp add -s user meerko with the URL.",
          command: `"meerko": { "url": "{url}", "transport": "http" }`,
        },
        { title: "Sign in", body: `The first time Meerko is used, you're asked to sign in. ${signIn}` },
        { title: "Ask", body: "Ask in plain language. Meerko shows under Customize → MCPs, where you can turn it off." },
      ],
    },
    alt: apiKeyAlt("Devin Desktop, in a headers object", BEARER),
    window: "DEVIN DESKTOP — AGENT",
    faq: [
      [
        "Is Windsurf now Devin Desktop?",
        "Yes. Devin's site says Devin Desktop is the new name for Windsurf. MCP servers are set in .devin/mcp_config.json in a project or ~/.config/devin/mcp_config.json for you.",
      ],
      [
        "My server shows Needs authentication. What do I do?",
        "Click Authenticate: Devin Desktop clears the stored sign-in and opens Meerko's again. It happens when a sign-in expires.",
      ],
    ],
    sources: [docsSources.devinMcp, docsSources.devinCliMcp, docsSources.windsurfRename],
    docs: "/docs/mcp-clients#config",
  },

  // ---------------------------------------------------------------------------------------------------------- Hermes
  {
    slug: "hermes",
    kind: "chat",
    name: "Hermes Agent",
    integration: "hermes",
    queries: `"hermes agent mcp" 90/mo; the brand, "hermes agent", 90,500 (KD 35) (DataForSEO, US, Nov 2026)`,
    title: "Hermes Agent MCP for Sales: Find Leads and Send Sequences | Meerko",
    description:
      "Add Meerko's MCP server to Hermes Agent with hermes mcp add: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft answers to replies.",
    h1: "Hermes Agent MCP for sales: find leads, send sequences and answer replies",
    via: "Add Meerko with hermes mcp add",
    cta: { label: "Connect Hermes Agent to Meerko →", href: "#setup" },
    question: "Can Hermes Agent do sales outreach?",
    answer: `Yes, with Meerko's MCP server. One hermes mcp add command with OAuth gives Hermes Agent ${toolCount} tools ${answerTail}`,
    only: [
      { title: "Sign in without a browser", body: "On a server, hermes mcp login meerko --flow device signs in with a code instead.", source: docsSources.hermesMcp },
      oauthFact,
    ],
    setup: {
      title: "Connect Meerko to Hermes Agent in three steps",
      sub: "In a terminal on the machine where Hermes runs.",
      steps: [
        { title: "Add the server", body: "Saved under mcp_servers in ~/.hermes/config.yaml.", command: "hermes mcp add meerko --url {url} --auth oauth" },
        { title: "Sign in", body: `On first connect Hermes opens Meerko's sign-in (or prints the link). ${signIn} If it didn't open, run hermes mcp login meerko.` },
        { title: "Ask", body: "Start a new session, or run /reload mcp, and ask in plain language." },
      ],
    },
    alt: apiKeyAlt("Hermes", BEARER),
    window: "HERMES AGENT",
    faq: [
      [
        "How do I add an MCP server to Hermes Agent?",
        "Run hermes mcp add meerko --url with the server URL from this page and --auth oauth. Hermes opens your browser to sign in on first connect; hermes mcp login meerko runs it again.",
      ],
    ],
    sources: [docsSources.hermesMcp],
    docs: "/docs/mcp-clients#values",
  },

  // ----------------------------------------------------------------------------------------------------------- Cline
  {
    slug: "cline",
    kind: "code",
    name: "Cline",
    integration: "cline",
    queries: `"cline mcp" 90/mo (KD 15), "cline mcp server" 20 (KD 3) (DataForSEO, US, Nov 2026)`,
    title: "Cline MCP for Sales: Add Meerko as a Remote Server in Cline | Meerko",
    description:
      "Add Meerko's MCP server to Cline as a remote server: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft answers to replies.",
    h1: "Cline MCP for sales: find leads, send sequences and answer replies from Cline",
    via: "Add Meerko as a remote server",
    cta: { label: "Connect Cline to Meerko →", href: "#setup" },
    question: "How do I add a remote MCP server to Cline?",
    answer: `In Cline's MCP Servers panel, open the Remote Servers tab and add the URL with the Streamable HTTP transport. Add Meerko's and Cline gets ${toolCount} tools ${answerTail}`,
    only: [
      { title: "In your editor or the CLI", body: "The Cline extension and the cline command both take remote servers.", source: docsSources.clineMcp },
      { title: "Set the transport", body: "Cline assumes the old SSE transport unless you choose Streamable HTTP, which Meerko uses.", source: docsSources.clineMcp },
    ],
    setup: {
      title: "Connect Meerko to Cline in three steps",
      sub: "In the Cline extension. In the CLI, see below.",
      steps: [
        { title: "Open Remote Servers", body: "Click the MCP Servers icon in Cline's toolbar, then the Remote Servers tab." },
        { title: "Add Meerko", body: "Server Name: meerko. Server URL: the URL below. Transport Type: Streamable HTTP. Click Add Server.", copyUrl: true },
        { title: "Ask", body: "Ask Cline in plain language." },
      ],
      after: `If the extension doesn't open a sign-in, use an API key: Configure MCP Servers opens the JSON, where the entry takes "type": "streamableHttp", the url and a headers object with ${BEARER}.`,
    },
    alt: {
      title: "Using the Cline CLI?",
      body: "Add the server, then run cline mcp and choose Authorize OAuth to sign in with your browser.",
      command: "cline mcp add meerko {url} --transport http",
      link: { href: "/docs/api-keys", label: "API keys" },
    },
    window: "CLINE — TASK",
    faq: [
      [
        "Does Cline support OAuth for remote MCP servers?",
        "The Cline CLI does: cline mcp has an Authorize OAuth action that runs the browser sign-in for a remote server. Cline's docs show the extension's remote servers with headers, so there you can use a Meerko API key.",
      ],
    ],
    sources: [docsSources.clineMcp],
    docs: "/docs/mcp-clients#values",
  },

  // --------------------------------------------------------------------------------------------------------- Raycast
  {
    slug: "raycast",
    kind: "chat",
    name: "Raycast",
    integration: "raycast",
    queries: `"raycast mcp" 50/mo (KD 4, 110 in Nov), "raycast mcp server" 10 (DataForSEO, US, Nov 2026)`,
    title: "Raycast MCP for Sales: Find Leads and Send Sequences from Raycast AI | Meerko",
    description:
      "Install Meerko's MCP server in Raycast over HTTP with OAuth: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft answers to replies from Raycast AI.",
    h1: "Raycast MCP for sales: find leads, send sequences and answer replies from Raycast AI",
    via: "Install Meerko as an HTTP server",
    cta: { label: "Connect Raycast to Meerko →", href: "#setup" },
    question: "Can Raycast connect to a remote MCP server?",
    answer: `Yes. Raycast installs MCP servers over HTTP, including Streamable HTTP, with OAuth. Install Meerko's and Raycast AI gets ${toolCount} tools ${answerTail}`,
    only: [
      { title: "Dynamic OAuth", body: "Choose OAuth Type Dynamic and Raycast registers itself with Meerko, then asks you to sign in.", source: docsSources.raycastMcp },
      { title: "A Raycast Pro feature", body: "Raycast marks MCP as a Pro feature.", source: docsSources.raycastMcp },
    ],
    setup: {
      title: "Connect Meerko to Raycast in three steps",
      sub: "In Raycast with Pro.",
      steps: [
        { title: "Install a server", body: "Open the Install MCP Server command. Name: Meerko. Transport: HTTP. URL: the URL below. OAuth Type: Dynamic.", copyUrl: true },
        { title: "Sign in", body: `Press Install MCP Server, then Sign In when Raycast asks. ${signIn}` },
        { title: "Ask", body: "In Raycast AI, ask in plain language." },
      ],
    },
    alt: apiKeyAlt("Raycast's HTTP Headers field", BEARER),
    window: "RAYCAST AI",
    faq: [
      [
        "How do I install a remote MCP server in Raycast?",
        "Open the Install MCP Server command, choose the HTTP transport, paste the server's URL, set OAuth Type to Dynamic and press Install MCP Server. Raycast then prompts you to sign in.",
      ],
    ],
    sources: [docsSources.raycastMcp],
    docs: "/docs/mcp-clients#values",
  },

  // ------------------------------------------------------------------------------------------------------------ Make
  {
    slug: "make",
    kind: "workflow",
    name: "Make",
    integration: "make",
    queries: `"make mcp" and "make mcp client" show no volume; "make.com lead generation" 10 (DataForSEO, US, Nov 2026). Built for parity with Antwork's /automate/make`,
    title: "Make MCP Client for Sales: Find Leads and Send Sequences from a Make Scenario | Meerko",
    description:
      "Connect Meerko to Make's MCP Client app: an AI step in your scenario can find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft answers to replies.",
    h1: "Make MCP for sales: find leads, send sequences and handle replies from a Make scenario",
    via: "Connect Meerko to Make's MCP Client",
    cta: { label: "Connect Make to Meerko →", href: "#setup" },
    question: "Can a Make scenario use Meerko's tools?",
    answer: `Yes. Make's MCP Client app connects a scenario to any MCP server by URL. Add Meerko's and the AI step in your scenario gets ${toolCount} tools ${answerTail}`,
    only: [
      { title: "Call one tool, or let AI pick", body: "Call a tool runs one Meerko tool; Execute an action with AI gives a task and the tools to use.", source: docsSources.makeMcpClient },
      { title: "An API key connection", body: "Make's MCP Client takes an API key for custom servers, so you paste a Meerko key.", source: docsSources.makeMcpClient },
    ],
    setup: {
      title: "Connect Meerko to Make in four steps",
      sub: "Make's MCP Client app is in open beta.",
      steps: [
        { title: "Create a key", body: "In Meerko, open Settings → API keys and create one. It starts with mk_ and is shown once.", link: { href: "/app/workspace#api-keys", label: "API keys" } },
        { title: "Add the module", body: "In your scenario, add the MCP Client app's Call a tool or Execute an action with AI module, and create a connection." },
        { title: "Add Meerko", body: "Under MCP Server choose + New MCP Server, paste the URL below and your key in API Key / Access token, then Save.", copyUrl: true },
        { title: "Give it a task", body: "Pick the tool, or write the task and choose which tools the AI may use." },
      ],
    },
    alt: {
      title: "Keep the key safe",
      body: "The key can use everything in its workspace. Revoke it under Settings → API keys if it leaks, and make a new one.",
      link: { href: "/docs/api-keys", label: "API keys" },
    },
    window: "MAKE — SCENARIO",
    faq: [
      [
        "How do I connect an MCP server to Make?",
        "Add a module from the MCP Client app, create a connection, choose + New MCP Server, and enter the server's URL and, for Meerko, an API key in API Key / Access token. Test it with Call a tool, then use Execute an action with AI.",
      ],
    ],
    sources: [docsSources.makeMcpClient],
    docs: "/docs/api-keys",
  },

  // ----------------------------------------------------------------------------------------------------- Claude Duet
  {
    slug: "claude-duet",
    kind: "chat",
    name: "Claude Duet",
    integration: "claude-duet",
    queries: `"claude duet" 33,100/mo (201,000 in Nov, launched Oct 2026); no sales queries yet (DataForSEO, US, Nov 2026)`,
    title: "Claude Duet for Sales: Let Duet Find Leads and Run Your Outbound | Meerko",
    description:
      "Connect Meerko to your Claude account and Claude Duet can find and verify leads, send sequences from your own Gmail or Outlook with your approval, and draft answers to replies while you're away.",
    h1: "Claude Duet for sales: let Duet find leads and keep your outbound moving",
    via: "Add Meerko as a connector on your Claude account",
    cta: { label: "Connect Claude Duet to Meerko →", href: addToClaudeUrl() },
    question: "Can Claude Duet do sales outreach?",
    answer: `Yes, with Meerko connected to your Claude account. Duet uses your account's connectors, so Meerko gives it ${toolCount} tools ${answerTail}`,
    only: [
      { title: "Uses your Claude connectors", body: "Anthropic says Duet uses the memory, skills and connectors from your Claude account. Add Meerko once.", source: docsSources.claudeDuet },
      { title: "Keeps working when you close it", body: "Give Duet a goal and it works on it in its own cloud computer, with a brief each morning.", source: docsSources.claudeDuet },
      {
        title: "On Pro, Max, Ultra and Team",
        body: "Duet is on iOS, Android, Mac and the web, except in the EEA, the UK and Switzerland for now.",
        source: docsSources.claudeDuetLaunch,
      },
    ],
    setup: {
      title: "Connect Meerko to Claude Duet in three steps",
      sub: "You add Meerko to Claude, and Duet picks it up.",
      steps: [
        { title: "Add the connector", body: "The button opens Claude's Add custom connector form with Meerko's name and URL filled in. Click Add.", link: { href: addToClaudeUrl(), label: "Open in Claude" } },
        { title: "Sign in", body: signIn },
        { title: "Give Duet a goal", body: "Open Duet and hand it the outbound, for example the prompts below." },
      ],
    },
    alt: {
      title: "In a regular Claude chat?",
      body: "The same connector works in Claude on the web, the desktop and mobile apps.",
      link: { href: "/claude", label: "Claude for sales" },
    },
    window: "CLAUDE DUET",
    faq: [
      [
        "Does Claude Duet send emails on its own?",
        "Anthropic says Duet checks with you before actions like sending a sensitive message, though not always for tasks you've scheduled. Meerko adds its own check: by default the workspace holds every sequence email and reply draft until you approve it, whatever the agent does.",
      ],
    ],
    sources: [docsSources.claudeDuet, docsSources.claudeDuetLaunch, docsSources.claudeConnectors],
    docs: "/docs/claude",
  },

  // ----------------------------------------------------------------------------------------------------- OpenAI dots
  {
    slug: "openai-dots",
    kind: "chat",
    name: "OpenAI dots",
    integration: "openai-dots",
    queries: `"openai dots" 9,900/mo (60,500 in Sep and Oct, launched 29 Sep 2026); no sales queries yet (DataForSEO, US, Nov 2026)`,
    title: "OpenAI Dots for Sales: Let Your Dot Find Leads and Follow Up | Meerko",
    description:
      "Install the Meerko plugin in ChatGPT and your dot can find and verify leads, send sequences from your own Gmail or Outlook with your approval, and check replies on a schedule.",
    h1: "OpenAI dots for sales: let your dot find leads and follow up",
    via: "Install the Meerko plugin in ChatGPT",
    cta: { label: "Connect your dot to Meerko →", href: CHATGPT_PLUGIN_URL },
    question: "Can an OpenAI dot use Meerko?",
    answer: `Yes. Dots use the plugins you've set up in ChatGPT, so with the Meerko plugin your dot gets ${toolCount} tools ${answerTail}`,
    only: [
      { title: "The same ChatGPT plugin", body: "OpenAI says dots share the plugins set up in ChatGPT. Install Meerko once.", source: docsSources.openaiDotsFaq },
      { title: "Recurring checks", body: "Ask your dot to run a recurring check, like this week's replies every morning.", source: docsSources.openaiDotsStart },
    ],
    setup: {
      title: "Connect Meerko to your dot in three steps",
      sub: "OpenAI lists dots for Pro, Plus (rolling out), Business, Enterprise and Edu.",
      steps: [
        { title: "Install the plugin", body: "Open Meerko in ChatGPT's plugin directory and connect it.", link: { href: CHATGPT_PLUGIN_URL, label: "Open in ChatGPT" } },
        { title: "Sign in", body: signIn },
        { title: "Give your dot a job", body: "For example a weekly batch of leads, or the replies every morning. Emails still wait for your approval." },
      ],
    },
    alt: {
      title: "In a ChatGPT chat?",
      body: "The same plugin works in any ChatGPT conversation: type @ and pick Meerko.",
      link: { href: "/chatgpt", label: "ChatGPT for sales" },
    },
    window: "CHATGPT — YOUR DOT",
    faq: [
      [
        "Which plans have dots?",
        "OpenAI's help center lists ChatGPT Pro and Plus (Plus rolling out gradually), Business Standard and Premium seats, and Enterprise, Edu and Healthcare workspaces.",
      ],
    ],
    sources: [docsSources.openaiDots, docsSources.openaiDotsFaq, docsSources.openaiDotsStart],
    docs: "/docs/chatgpt",
  },

  // ------------------------------------------------------------------------------------------------------------ Muse
  {
    slug: "muse",
    kind: "chat",
    name: "Muse",
    integration: "muse",
    queries: `"meta muse" 40,500/mo (301,000 in Sep, launched Sep 2026); no sales or connector queries yet (DataForSEO, US, Nov 2026)`,
    title: "Meta Muse Connectors for Sales: Add Meerko as a Custom Connector | Meerko",
    description:
      "Add Meerko to Meta's Muse as a custom connector: find and verify leads, send sequences from your own Gmail or Outlook with your approval, and answer replies from Muse.",
    h1: "Muse for sales: find leads, send sequences and follow up from Meta's Muse",
    via: "Add Meerko as a custom connector",
    cta: { label: "Connect Muse to Meerko →", href: "#setup" },
    question: "Can Meta's Muse connect to Meerko?",
    answer: `Yes. Muse adds custom connectors by URL, from a message or from its settings. Add Meerko's and Muse gets ${toolCount} tools ${answerTail}`,
    only: [
      { title: "Add it by asking", body: "Send Muse the connector's URL in a message and it adds it.", source: docsSources.museConnectors },
      { title: "In the US and Canada", body: "Meta's personal agent is available there.", source: docsSources.museAvailability },
    ],
    setup: {
      title: "Connect Meerko to Muse in three steps",
      sub: "Meta doesn't review custom connectors, and asks you to grant access to them with caution.",
      steps: [
        { title: "Send the URL", body: "Send Muse: Add my Meerko connector, followed by the URL. Or open Settings, then Connectors, then Add custom connector.", copyUrl: true },
        { title: "Sign in", body: `Open the sign-in link Muse gives you. ${signIn}` },
        { title: "Ask", body: "Ask Muse in plain language." },
      ],
    },
    alt: {
      title: "Other AI clients",
      body: "Meerko's server works with any client that supports remote MCP servers with OAuth.",
      link: { href: "/docs/mcp-clients#muse", label: "Muse setup" },
    },
    window: "MUSE",
    faq: [
      [
        "How do I add a custom connector to Muse?",
        "Send Muse a message like Add my Meerko connector with the URL from this page, or open Settings, then Connectors, then Add custom connector. Then open the sign-in link it gives you.",
      ],
    ],
    sources: [docsSources.museConnectors, docsSources.museAvailability],
    docs: "/docs/mcp-clients#muse",
  },
];

export const clientPages = Object.fromEntries(pages.map((s) => [s.slug, page(s)])) as Record<ClientSlug, AssistantPage>;
