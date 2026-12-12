// The registry of integrations: the /integrations hub, its marketing pages, the footer and the sitemap read from it.
// Only what Meerko connects to today, each linking to the page that documents it.

export type IntegrationGroup = "AI agents" | "Mailboxes" | "Lead data" | "Notifications" | "Developers";

export const INTEGRATION_GROUPS: { group: IntegrationGroup; tagline: string }[] = [
  { group: "AI agents", tagline: "Drive Meerko from the agent you already use, over MCP." },
  { group: "Mailboxes", tagline: "Send from your own inbox, so replies land where you read mail." },
  { group: "Lead data", tagline: "Where people, companies and work emails come from." },
  { group: "Notifications", tagline: "Hear about replies, and let your agent draft the answers." },
  { group: "Developers", tagline: "Script anything the dashboard does." },
];

export interface Integration {
  slug: string;
  name: string;
  group: IntegrationGroup;
  /** One sentence for the hub card. */
  summary: string;
  /** Where the card links: a marketing page under /integrations, or the docs page that covers it. */
  href: string;
  /** A logo in public/logos, when we have one; otherwise the card shows its initial. */
  logo?: string;
  /** Several logos side by side, when one entry covers several providers. */
  logos?: string[];
  /** The logo is a black mark, so it is inverted on the dark background. */
  mono?: boolean;
  /** How it's set up, shown as a tag. */
  setup: "Built in" | "Sign in" | "App password" | "Your own key" | "One command" | "Paste a URL";
  /** True when /integrations/<slug> is its own page (see app/integrations). */
  page?: boolean;
}

export const integrations: Integration[] = [
  { slug: "claude", name: "Claude", group: "AI agents", logo: "/logos/agents/claude.svg", setup: "Sign in", href: "/claude", summary: "Add Meerko as a connector in Claude on the web or desktop and run your outbound from a chat." },
  { slug: "chatgpt", name: "ChatGPT", group: "AI agents", logo: "/logos/agents/openai.svg", mono: true, setup: "Sign in", href: "/chatgpt", summary: "Add the Meerko plugin from ChatGPT's plugin directory and use it in any conversation." },
  { slug: "perplexity", name: "Perplexity", group: "AI agents", logo: "/logos/agents/perplexity.svg", setup: "Sign in", href: "/perplexity", summary: "Upload the Meerko plugin to Perplexity: the connector plus skills for leads, sequences and replies." },
  { slug: "mistral", name: "Mistral Vibe", group: "AI agents", logo: "/logos/agents/mistral.svg", setup: "Paste a URL", href: "/mistral", summary: "Add Meerko as a custom connector in Mistral Vibe (formerly Le Chat) and sign in." },
  { slug: "claude-code", name: "Claude Code", group: "AI agents", logo: "/logos/agents/claude.svg", setup: "One command", href: "/claude-code", summary: "Add the hosted MCP server and run prospecting, sequences and replies from your terminal." },
  { slug: "n8n", name: "n8n", group: "AI agents", logo: "/logos/agents/n8n.png", setup: "Sign in", href: "/n8n", summary: "Give an n8n AI Agent node Meerko's tools through the MCP Client Tool, signed in with OAuth2." },
  { slug: "codex", name: "Codex", group: "AI agents", logo: "/logos/agents/openai.svg", mono: true, setup: "One command", href: "/codex", summary: "Add Meerko to OpenAI Codex as a remote MCP server." },
  { slug: "cursor", name: "Cursor", group: "AI agents", logo: "/logos/agents/cursor.svg", mono: true, setup: "One command", href: "/cursor", summary: "Add Meerko to Cursor, now Grok Build, in one click and sign in with your browser." },
  { slug: "gemini", name: "Gemini", group: "AI agents", logo: "/logos/agents/gemini.svg", setup: "Paste a URL", href: "/gemini", summary: "Add Meerko to the Gemini app as a custom app, then pick it with @ in a chat." },
  { slug: "openclaw", name: "OpenClaw", group: "AI agents", logo: "/logos/agents/openclaw.png", setup: "One command", href: "/openclaw", summary: "Add Meerko with openclaw mcp add and message your agent from anywhere." },
  { slug: "vscode", name: "VS Code", group: "AI agents", logo: "/logos/agents/vscode.png", setup: "Paste a URL", href: "/vscode", summary: "Add Meerko as an HTTP MCP server for GitHub Copilot in VS Code." },
  { slug: "antigravity", name: "Antigravity CLI", group: "AI agents", logo: "/logos/agents/antigravity.png", setup: "One command", href: "/antigravity", summary: "Add Meerko to Google's Antigravity CLI with agy mcp add." },
  { slug: "gemini-cli", name: "Gemini CLI", group: "AI agents", logo: "/logos/agents/gemini.svg", setup: "One command", href: "/gemini-cli", summary: "Add Meerko to Gemini CLI and sign in with /mcp auth." },
  { slug: "grok", name: "Grok", group: "AI agents", logo: "/logos/agents/grok.svg", mono: true, setup: "Paste a URL", href: "/grok", summary: "Add Meerko as a custom connector at grok.com/connectors." },
  { slug: "lm-studio", name: "LM Studio", group: "AI agents", logo: "/logos/agents/lmstudio.svg", mono: true, setup: "Your own key", href: "/lm-studio", summary: "Give a local model Meerko's tools from LM Studio's mcp.json." },
  { slug: "goose", name: "goose", group: "AI agents", logo: "/logos/agents/goose.png", setup: "Sign in", href: "/goose", summary: "Add Meerko to goose as a remote extension in one click." },
  { slug: "windsurf", name: "Windsurf", group: "AI agents", logo: "/logos/agents/windsurf.svg", mono: true, setup: "Paste a URL", href: "/windsurf", summary: "Add Meerko to Windsurf, now Devin Desktop, and sign in on first use." },
  { slug: "hermes", name: "Hermes Agent", group: "AI agents", logo: "/logos/agents/hermes.png", setup: "One command", href: "/hermes", summary: "Add Meerko to Hermes Agent with hermes mcp add and OAuth." },
  { slug: "cline", name: "Cline", group: "AI agents", logo: "/logos/agents/cline.svg", mono: true, setup: "Paste a URL", href: "/cline", summary: "Add Meerko to Cline as a remote server with Streamable HTTP." },
  { slug: "raycast", name: "Raycast", group: "AI agents", logo: "/logos/agents/raycast.svg", mono: true, setup: "Sign in", href: "/raycast", summary: "Install Meerko in Raycast over HTTP with dynamic OAuth." },
  { slug: "make", name: "Make", group: "AI agents", logo: "/logos/agents/make.png", setup: "Your own key", href: "/make", summary: "Use Meerko's tools in a Make scenario through the MCP Client app." },
  { slug: "claude-duet", name: "Claude Duet", group: "AI agents", logo: "/logos/agents/claude-duet.svg", setup: "Sign in", href: "/claude-duet", summary: "Add Meerko to your Claude account and let Duet run your outbound." },
  { slug: "openai-dots", name: "OpenAI dots", group: "AI agents", logo: "/logos/agents/openai.svg", mono: true, setup: "Sign in", href: "/openai-dots", summary: "Install the Meerko plugin in ChatGPT and give your dot a job." },
  { slug: "muse", name: "Muse", group: "AI agents", logo: "/logos/agents/muse.svg", setup: "Paste a URL", href: "/muse", summary: "Add Meerko to Meta's Muse as a custom connector." },
  { slug: "claude-routines", name: "Claude Code routines", group: "Notifications", logo: "/logos/agents/claude.svg", setup: "Paste a URL", href: "/docs/wake-your-agent", summary: "Meerko starts your routine when replies arrive, so the drafts are ready when you are. It can't send." },
  { slug: "gmail", name: "Gmail & Google Workspace", group: "Mailboxes", logo: "/logos/integrations/gmail.png", setup: "App password", page: true, href: "/integrations/gmail", summary: "Personalized sequences with follow-ups in the same thread, sent from your own Gmail." },
  { slug: "outlook", name: "Outlook & Microsoft 365", group: "Mailboxes", logo: "/logos/integrations/outlook.png", setup: "Sign in", page: true, href: "/integrations/outlook", summary: "Mail merge with follow-ups from Outlook, connected with Sign in with Microsoft." },
  { slug: "imap", name: "Zoho, Fastmail & IMAP", group: "Mailboxes", logos: ["/logos/integrations/zoho.svg", "/logos/integrations/fastmail.svg"], setup: "App password", href: "/docs/mailboxes#connect", summary: "Any provider with IMAP and SMTP over TLS connects the same way as Gmail." },
  { slug: "icypeas", name: "Icypeas", group: "Lead data", logo: "/logos/integrations/icypeas.png", setup: "Built in", href: "/docs/finding-leads", summary: "People and company search, email finding and phone numbers, included on Meerko Cloud. Bring your own key to skip credits." },
  { slug: "firecrawl", name: "Firecrawl", group: "Lead data", logo: "/logos/integrations/firecrawl.png", setup: "Your own key", href: "/docs/credits#firecrawl", summary: "Add your Firecrawl key and email finding tries FullEnrich's data when Icypeas misses, with no Meerko credits." },
  { slug: "generect", name: "Generect", group: "Lead data", setup: "Built in", href: "/docs/credits#generect", summary: "A last try at the phone numbers (on Pro) and emails Icypeas misses. On Pro or self-hosted, bring your own key to use it without credits." },
  { slug: "slack", name: "Slack", group: "Notifications", logo: "/logos/integrations/slack.png", setup: "Sign in", href: "/docs/slack", summary: "Replies and drafts in a channel, with Approve and Discard buttons, and /meerko for what's waiting." },
  { slug: "webhooks", name: "Webhooks", group: "Notifications", setup: "Paste a URL", href: "/docs/wake-your-agent", summary: "A signed call to any agent or workflow (Agent SDK, n8n, CI) when new replies wait." },
  { slug: "api", name: "REST API", group: "Developers", setup: "Your own key", href: "/docs/api", summary: "Every dashboard action over HTTP, with an OpenAPI 3.1 document." },
  { slug: "cli", name: "CLI", group: "Developers", setup: "One command", href: "/docs/cli", summary: "The meerko command for your terminal and scripts." },
];

export const integrationBySlug = (slug: string) => integrations.find((i) => i.slug === slug)!;
/** The integrations that have their own marketing page. */
export const integrationPages = integrations.filter((i) => i.page);
