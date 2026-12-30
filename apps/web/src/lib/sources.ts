// Every claim the site makes about another product lives here, with the page it came from.
// Re-check these when you touch them: prices and features change. Anything we can't source stays off the site.

export const CHECKED_ON = "5 Nov 2026";

/** Entry-level paid plans, billed monthly, as listed on each vendor's own pricing page. */
export const stackPrices = [
  { tool: "Clay", logo: "/logos/clay.png", job: "Tables & enrichment", plan: "Launch", price: 185, url: "https://www.clay.com/pricing" },
  { tool: "Instantly", logo: "/logos/instantly.png", job: "Sending", plan: "Growth", price: 47, url: "https://instantly.ai/pricing" },
  { tool: "HubSpot", logo: "/logos/hubspot.svg", job: "CRM", plan: "Sales Hub Starter, 1 seat", price: 20, url: "https://www.hubspot.com/pricing/sales" },
  { tool: "Zapier", logo: "/logos/zapier.svg", job: "Glue", plan: "Professional, 750 tasks", price: 29.99, url: "https://zapier.com/pricing" },
];

/** Each agent's own documentation for adding an MCP server. */
export const agentDocs: Record<string, string> = {
  "Claude Code": "https://code.claude.com/docs/en/mcp",
  Codex: "https://developers.openai.com/codex/mcp",
  Cursor: "https://docs.grok.com/build/agents-window/mcp",
  Grok: "https://docs.grok.com/grok/connectors",
};

/** Clay, for /alternatives/clay. Only what Clay's own pages say. */
export const claySources = {
  pricing: { label: "Clay pricing", url: "https://www.clay.com/pricing" },
  globalInbox: { label: "Clay University: Global Inbox", url: "https://university.clay.com/lessons/global-inbox" },
};

/** For /gtm-engineer. Attributed claims ("Clay says…") are what each source states. */
export const gtmSources = {
  clay: { label: "Clay: GTM Engineering: What It Is, How It Works, and How to Hire", url: "https://www.clay.com/blog/gtm-engineering" },
  apollo: { label: "Apollo: Who Is a GTM Engineer and What Skills Do They Need?", url: "https://www.apollo.io/insights/who-is-a-gtm-engineer-and-what-skills-do-they-need" },
  cargo: { label: "Cargo: GTM Engineer Salary (published 20 Jul 2026)", url: "https://www.getcargo.ai/blog/gtm-engineer-salary" },
};

/** Google, for the deliverability guides. */
export const googleSources = {
  gmailLimits: { label: "Gmail Help: Limits for sending & getting mail", url: "https://support.google.com/mail/answer/22839" },
  workspaceLimits: {
    label: "Google Workspace: Gmail sending limits in Google Workspace",
    url: "https://knowledge.workspace.google.com/admin/gmail/gmail-sending-limits-in-google-workspace",
  },
  senderGuidelines: { label: "Gmail Help: Email sender guidelines", url: "https://support.google.com/a/answer/81126" },
  /** Checked 14 Dec 2026: 10,000 messages and 10,000 unique recipients per user per 24 hours, 100 recipients per SMTP transaction, counted apart from Gmail's limits. */
  smtpRelayLimits: { label: "Google Workspace Admin Help: Route outgoing SMTP relay messages through Google", url: "https://support.google.com/a/answer/2956491" },
  /** Checked 14 Dec 2026: the 550 5.4.5, 550 5.7.1, 421 4.7.28 and 450 4.2.1 texts quoted on /guides/gmail-sending-limits. */
  smtpErrors: { label: "Google Workspace Admin Help: SMTP error reference", url: "https://support.google.com/a/answer/3726730" },
  /** Checked 14 Dec 2026: 6,000 quota units per user per minute, messages.send costs 100, 500 recipients per message, 403 on excess. */
  gmailApiQuota: { label: "Gmail API: Usage limits", url: "https://developers.google.com/workspace/gmail/api/reference/quota" },
  /** Checked 10 Nov 2026: why App passwords can be missing, and that a password change revokes them. */
  appPasswords: { label: "Google Account Help: Sign in with app passwords", url: "https://support.google.com/accounts/answer/185833" },
  imapAdmin: { label: "Google Workspace Admin Help: Turn POP & IMAP on or off for users", url: "https://support.google.com/a/answer/105694" },
  /** Checked 10 Nov 2026: gmail.send is sensitive; gmail.readonly, gmail.metadata and gmail.modify are restricted. */
  gmailScopes: { label: "Gmail API: Choose Gmail API scopes", url: "https://developers.google.com/workspace/gmail/api/auth/scopes" },
  restrictedScopes: { label: "Google Cloud Help: Restricted scope verification", url: "https://support.google.com/cloud/answer/13465431" },
};

/** US law on commercial email. Checked 29 Dec 2026 in a browser: ftc.gov answers 404 to scripts, on every page tried, but the guide is there. */
export const ftcCanSpam = { label: "FTC: CAN-SPAM Act: A Compliance Guide for Business", url: "https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business" };

/** Apollo and Instantly, for /alternatives and /compare. Only what their own pages state. Apollo's checked 28 Dec 2026. */
export const apolloSources = {
  pricing: { label: "Apollo pricing", url: "https://www.apollo.io/pricing" },
  mcp: { label: "Apollo docs: Apollo MCP", url: "https://docs.apollo.io/docs/apollo-mcp" },
  /** For /compare/apollo-vs-lusha, checked 28 Dec 2026. */
  mcpProduct: { label: "Apollo MCP", url: "https://www.apollo.io/product/mcp" },
  extension: { label: "Apollo Chrome Extension", url: "https://www.apollo.io/product/chrome-extension" },
  data: { label: "Apollo Data", url: "https://www.apollo.io/product/b2b-data" },
  /** For the alternatives lists, checked 30 Dec 2026. */
  linkedin: { label: "Apollo Knowledge Base: Complete LinkedIn tasks in a sequence", url: "https://knowledge.apollo.io/hc/en-us/articles/5646233248269-Complete-LinkedIn-Tasks-in-a-Sequence" },
};
export const instantlySources = {
  pricing: { label: "Instantly pricing", url: "https://instantly.ai/pricing" },
  /** Checked 28 Dec 2026, for /compare/lemlist-vs-instantly. */
  mcp: { label: "Instantly developer docs: MCP introduction", url: "https://developer.instantly.ai/mcp/introduction" },
  /** For the alternatives lists, checked 30 Dec 2026. */
  markdown: { label: "Instantly pricing, text version", url: "https://instantly.ai/pricing.md" },
  linkedin: { label: "Instantly: LinkedIn prospecting", url: "https://instantly.ai/blog/linkedin-prospecting/" },
};

/** Reply.io, lemlist, Smartlead and Hunter, for /alternatives and /compare. Each vendor's own pricing page, checked 5 Nov 2026. */
export const replySources = { pricing: { label: "Reply.io pricing", url: "https://reply.io/pricing/" } };
export const lemlistSources = {
  pricing: { label: "lemlist pricing", url: "https://www.lemlist.com/pricing" },
  /** Checked 28 Dec 2026, for /compare/lemlist-vs-instantly. */
  mcpSetup: { label: "lemlist developer docs: MCP server setup", url: "https://developer.lemlist.com/mcp/setup" },
  mcpTools: {
    label: "lemlist Help Center: lemlist MCP full tools reference",
    url: "https://help.lemlist.com/en/articles/15565943-lemlist-mcp-full-tools-reference",
  },
};
/** Oxygen, for /alternatives/oxygen. Oxygen's own pricing page (plans, credit table and FAQ), checked 10 Nov 2026. */
export const oxygenSources = { pricing: { label: "Oxygen pricing", url: "https://www.oxygen-agent.com/pricing" } };
/** Mailshake, for /alternatives/mailshake. Mailshake's own pricing page (plans, add-ons and FAQ), checked 7 Dec 2026. */
export const mailshakeSources = { pricing: { label: "Mailshake pricing", url: "https://mailshake.com/pricing/" } };
export const smartleadSources = {
  pricing: { label: "Smartlead pricing", url: "https://www.smartlead.ai/pricing" },
  /** For the alternatives lists, checked 30 Dec 2026. */
  markdown: { label: "Smartlead pricing, text version", url: "https://www.smartlead.ai/pricing.md" },
  channels: { label: "Smartlead: types of outreach tools", url: "https://www.smartlead.ai/blog/outreach-tools-types" },
};
export const hunterSources = { pricing: { label: "Hunter pricing", url: "https://hunter.io/pricing" } };
/** Woodpecker, for /alternatives/woodpecker. Woodpecker's own pricing page (plans, add-ons, feature list and FAQ), checked 7 Dec 2026. */
export const woodpeckerSources = {
  pricing: { label: "Woodpecker pricing", url: "https://woodpecker.co/pricing/" },
  /** US dollar prices, for the alternatives lists, checked 30 Dec 2026. */
  markdown: { label: "Woodpecker pricing in US dollars, text version", url: "https://woodpecker.co/pricing.md" },
};
/** Lusha, for /alternatives/lusha. Lusha's own pricing page (plans, feature table and FAQ) and Engage page (FAQ), checked 14 Dec 2026. */
export const lushaSources = {
  pricing: { label: "Lusha pricing", url: "https://www.lusha.com/pricing/" },
  engage: { label: "Lusha Engage", url: "https://www.lusha.com/engage/" },
  /** For /compare/apollo-vs-lusha, checked 28 Dec 2026 (as were the two above). */
  extension: { label: "Lusha Chrome extension", url: "https://www.lusha.com/lusha-extension/" },
  data: { label: "Lusha data", url: "https://www.lusha.com/data/" },
  mcp: { label: "Lusha: Connect Lusha MCP to your AI tools", url: "https://www.lusha.com/campus/ai-connectors/" },
};
/** ZoomInfo, for /alternatives/zoominfo. ZoomInfo's pricing page (packages, feature table and FAQ), checked 21 Dec 2026,
 *  and its MCP docs (docs.zoominfo.com redirects to docs.gtm.ai), checked 7 Dec 2026 for /guides/zoominfo-mcp. */
export const zoominfoSources = {
  pricing: { label: "ZoomInfo pricing", url: "https://www.zoominfo.com/pricing" },
  mcp: { label: "ZoomInfo docs: Connect to ZoomInfo MCP", url: "https://docs.gtm.ai/docs/connect-to-zoominfo-mcp" },
  /** For /compare/apollo-vs-zoominfo, checked 28 Dec 2026. */
  mcpTools: { label: "ZoomInfo docs: Available MCP Tools", url: "https://docs.gtm.ai/docs/available-mcp-tools" },
};
/** Snov.io, for /alternatives/snov. Snov.io's own pricing page (plan cards, plan comparison table and FAQ), checked 30 Dec 2026. */
export const snovSources = {
  pricing: { label: "Snov.io pricing", url: "https://snov.io/pricing" },
  /** For the alternatives lists, checked 30 Dec 2026. */
  linkedin: { label: "Snov.io Knowledge Base: LinkedIn Automation FAQ", url: "https://snov.io/knowledgebase/faq-linkedin-automation/" },
};
/** Klenty and La Growth Machine, for the alternatives lists, checked 30 Dec 2026. */
export const klentySources = {
  pricing: { label: "Klenty sales engagement pricing", url: "https://www.klenty.com/sales-engagement-platform/pricing/" },
  linkedin: { label: "Klenty Help Center: LinkedIn integration", url: "https://support.klenty.com/en/articles/10678176-linkedin-integration" },
};
/**
 * La Growth Machine's page has its own "US Dollars / Euros" switch, and picks one from the visitor's time zone. With a New York
 * time zone it opened in dollars ($69, $138 and $207 on Monthly); with a Madrid one, in euros (€60, €120 and €180), and the
 * switch showed the same dollar prices. The lists use the dollars it shows, not a conversion of ours.
 */
export const lgmSources = { pricing: { label: "La Growth Machine pricing", url: "https://lagrowthmachine.com/pricing/" } };
/** Our own pages, for Meerko's entry in the alternatives lists. */
export const meerkoSources = {
  pricing: { label: "Meerko pricing", url: "/pricing" },
  sequences: { label: "Meerko docs: Sequences", url: "/docs/sequences" },
  mailboxes: { label: "Meerko docs: Mailboxes", url: "/docs/mailboxes" },
  selfHosting: { label: "Meerko docs: Self-hosting", url: "/docs/self-hosting" },
};
/** Outreach, for /alternatives/outreach. Its own pages, checked 28 Dec 2026: no prices are published (packages are quoted by sales). */
export const outreachSources = {
  pricing: { label: "Outreach pricing and packages", url: "https://www.outreach.ai/pricing" },
  engagement: { label: "Outreach: Sales engagement platform", url: "https://www.outreach.ai/platform/features/sales-engagement" },
  forecasting: { label: "Outreach: Sales forecasting software", url: "https://www.outreach.ai/platform/features/forecasting" },
  enrichment: { label: "Outreach: Smart Data Enrichment", url: "https://www.outreach.ai/why-outreach/agentic-ecosystem/smart-data-enrichment" },
  mailbox: { label: "Outreach Support: How to connect a primary email", url: "https://support.outreach.io/support/solutions/articles/159000425548-how-to-connect-a-primary-email-to-outreach" },
  /** Who can use it; the tools themselves are listed at developers.outreach.io/mcp-server/tool-catalog. */
  mcp: { label: "Outreach Support: Outreach MCP Server overview", url: "https://support.outreach.io/support/solutions/articles/159000425158" },
};
/** Seamless.AI, for /alternatives/seamless-ai. Its own pages, checked 21 Dec 2026: no plan prices are published (the
 *  pricing link opens a sales form). */
export const seamlessSources = {
  pricing: { label: "Seamless.AI pricing inquiry", url: "https://seamless.ai/pricing-inquiry" },
  credits: { label: "Seamless.AI bulk credits", url: "https://seamless.ai/products/bulk-credits" },
  extension: { label: "Seamless.AI Chrome extension", url: "https://seamless.ai/products/chrome-extension" },
  connect: { label: "Seamless.AI Connect", url: "https://seamless.ai/products/connect" },
  mcp: { label: "Seamless.AI MCP", url: "https://seamless.ai/products/mcp" },
  api: { label: "Seamless.AI API", url: "https://seamless.ai/products/api" },
};
/** GMass, for /alternatives/gmass. Its pricing page (plan features, prices shown in the visitor's local currency), its FAQ
 *  and its MCP server post (20 Nov 2026), checked 14 Dec 2026. */
export const gmassSources = {
  pricing: { label: "GMass pricing", url: "https://www.gmass.co/pricing" },
  faq: { label: "GMass FAQ", url: "https://www.gmass.co/faq" },
  mcp: { label: "GMass blog: GMass MCP Server", url: "https://www.gmass.co/blog/mcp-server/" },
};
/** RocketReach, for /alternatives/rocketreach. Its pricing page, unlimited lookups FAQ, MCP, Chrome extension and
 *  Sequences pages, checked 21 Dec 2026. */
export const rocketreachSources = {
  pricing: { label: "RocketReach pricing", url: "https://rocketreach.co/pricing" },
  unlimited: { label: "RocketReach: Unlimited Credits FAQ", url: "https://rocketreach.co/resources/unlimitedcredits-faq/" },
  mcp: { label: "RocketReach MCP", url: "https://rocketreach.co/resources/products/mcp/" },
  extension: { label: "RocketReach Email Finder Extension", url: "https://rocketreach.co/resources/products/email-finder-extension/" },
  sequences: { label: "RocketReach Sequences", url: "https://rocketreach.co/resources/products/messages/" },
};
/** Salesloft, for /alternatives/salesloft. Its pricing page (packages, add-ons and FAQ; no prices published), Cadence page
 *  and help articles, checked 28 Dec 2026. */
export const salesloftSources = {
  pricing: { label: "Salesloft pricing", url: "https://www.salesloft.com/pricing" },
  cadence: { label: "Salesloft Cadence", url: "https://www.salesloft.com/platform/sales-engagement-software" },
  email: { label: "Salesloft Help: Available Email Clients", url: "https://help.salesloft.com/s/article/Salesloft-Available-Email-Clients" },
  mcp: { label: "Salesloft Help: Salesloft MCP Server", url: "https://help.salesloft.com/s/article/Salesloft-MCP-Server" },
};

/** For /docs/crm. Checked 10 Nov 2026. */
export const crmSources = {
  hubspotServiceKeys: { label: "HubSpot changelog: Legacy APIs and apps, what's going unsupported and when", url: "https://developers.hubspot.com/changelog/legacy-apis-and-legacy-apps-whats-going-unsupported-and-when" },
  attioApiKey: { label: "Attio Help: Generating an API key", url: "https://attio.com/help/apps/other-apps/generating-an-api-key" },
};

/** For /docs: the setup steps that depend on other products. */
export const docsSources = {
  claudeCodeMcp: { label: "Claude Code docs: Connect Claude Code to tools via MCP", url: "https://code.claude.com/docs/en/mcp" },
  /** Checked 28 Nov 2026: /plugin marketplace add owner/repo, /plugin install name@marketplace, plugin skills run as /plugin:skill. */
  claudeCodePlugins: { label: "Claude Code docs: Install and manage plugins", url: "https://code.claude.com/docs/en/discover-plugins" },
  claudeConnectors: { label: "Claude Help: Getting started with custom connectors using remote MCP", url: "https://support.claude.com/en/articles/11175166-getting-started-with-custom-connectors-using-remote-mcp" },
  chatgptMcp: { label: "OpenAI Apps SDK: Connect from ChatGPT", url: "https://developers.openai.com/apps-sdk/deploy/connect-chatgpt" },
  /** Checked 30 Dec 2026, as were Claude's page above and Perplexity's below: the steps in components/site/own-server.tsx. */
  chatgptCustomMcp: { label: "OpenAI Help: Connecting custom MCP servers in ChatGPT", url: "https://help.openai.com/en/articles/12584461-developer-mode-apps-and-full-mcp-connectors-in-chatgpt-beta" },
  perplexityConnectors: { label: "Perplexity Help: Adding custom remote connectors", url: "https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors" },
  codexMcp: { label: "OpenAI Codex docs: Model Context Protocol", url: "https://developers.openai.com/codex/mcp" },
  /**
   * Checked 11 Dec 2026: cursor.com/docs now redirects here. ~/.cursor/mcp.json or .cursor/mcp.json, `url` for a remote
   * server, OAuth with PKCE and dynamic client registration, servers toggled from Customize in the sidebar.
   */
  cursorMcp: { label: "Grok Build docs (formerly Cursor): Model Context Protocol", url: "https://docs.grok.com/build/agents-window/mcp" },
  /** Checked 11 Dec 2026: cursor://anysphere.cursor-deeplink/mcp/install?name=…&config=<base64 of the server's JSON>. */
  cursorInstallLinks: { label: "Grok Build docs: MCP install links", url: "https://docs.grok.com/build/agents-window/mcp/install-links" },
  /** Checked 11 Dec 2026: cursor.com says "Cursor is now Grok Build" and links this announcement. */
  cursorRename: { label: "xAI: Cursor is now Grok Build", url: "https://grok.com/news/cursor-is-now-grok-build" },
  /**
   * Checked 11 Dec 2026: Chat: Open Customizations → MCP Servers → Add Server (+) → HTTP (HTTP or Server-Sent Events);
   * or MCP: Add Server in the Command Palette; complete authorization when prompted (Authenticate in the server's actions).
   */
  vscodeMcp: { label: "VS Code docs: Add and use MCP servers", url: "https://code.visualstudio.com/docs/copilot/customization/mcp-servers" },
  /**
   * Checked 11 Dec 2026: "Devin Desktop is the new name for Windsurf"; servers in ~/.config/devin/mcp_config.json under
   * mcpServers, a remote one with `url` and `"transport": "http"`; OAuth for every transport, prompted on first use;
   * Customize → MCPs lists them. `devin mcp add -s user <name> <URL>` and `devin mcp login <name>` in the CLI docs.
   */
  devinMcp: { label: "Devin docs: Devin Local customizations (MCP)", url: "https://docs.devin.ai/desktop/cascade/mcp" },
  devinCliMcp: { label: "Devin docs: MCP configuration", url: "https://docs.devin.ai/cli/extensibility/mcp/configuration" },
  windsurfRename: { label: "Devin: Windsurf is now Devin Desktop", url: "https://devin.ai/blog/windsurf-is-now-devin-desktop" },
  /**
   * Checked 11 Dec 2026: gemini.google.com → Settings → Connected Apps → Custom apps → Add a custom app, MCP server URL,
   * Next; Advanced features only without dynamic client registration; 18+, US, personal account, History on, English;
   * added on the web only, then usable on mobile too; @ to pick the app in a prompt.
   */
  geminiCustomApps: { label: "Gemini Apps Help: Connect custom apps to Gemini", url: "https://support.google.com/gemini/answer/17209137" },
  /**
   * Checked 11 Dec 2026: `agy mcp add <name> <url>` (http detected from the URL); ~/.gemini/config/mcp_config.json;
   * /mcp → the server marked [Auth Needed] → Authenticate, then paste the code the browser shows; automatic with
   * dynamic client registration.
   */
  antigravityMcp: { label: "Antigravity docs: MCP", url: "https://antigravity.google/docs/mcp" },
  /**
   * Checked 11 Dec 2026: grok.com/connectors → New Connector → Custom → MCP server URL; the server must be reachable over
   * the public internet; "Connectors are available to all Grok users"; on Business and Enterprise an admin provisions them.
   */
  grokConnectors: { label: "Grok docs: Connectors", url: "https://docs.grok.com/grok/connectors" },
  /**
   * Checked 11 Dec 2026: `hermes mcp add <name> --url <url> --auth oauth`; on first connect it prints an authorize URL,
   * opens the browser when it can and waits on a loopback port; `hermes mcp login <server>`; `/reload mcp`.
   */
  hermesMcp: { label: "Hermes Agent docs: MCP", url: "https://hermesagent.com/docs/user-guide/features/mcp" },
  /** Checked 11 Dec 2026: `openclaw mcp add <name> --url <url> --transport streamable-http`, `openclaw mcp login <name>`. */
  openclawMcp: { label: "OpenClaw docs: openclaw mcp", url: "https://docs.openclaw.ai/cli/mcp" },
  /**
   * Checked 11 Dec 2026: Node "MCP Client Tool", a tool of the AI Agent node; authentication None, Bearer, header,
   * multiple headers or OAuth2; Tools to Include All, Selected or All Except. The MCP OAuth2 credential's Register Client
   * Automatically (Use Dynamic Client Registration on older versions) is on by default.
   */
  n8nMcpTool: { label: "n8n docs: MCP Client Tool node", url: "https://docs.n8n.io/integrations/builtin/cluster-nodes/sub-nodes/n8n-nodes-langchain.toolmcp/" },
  n8nMcpCredential: { label: "n8n docs: MCP credentials", url: "https://docs.n8n.io/integrations/builtin/credentials/mcp/" },
  /**
   * Checked 11 Dec 2026, open beta: MCP Server → + New MCP Server, URL, API Key / Access token; modules Execute an action
   * with AI and Call a tool.
   */
  makeMcpClient: { label: "Make: MCP Client app", url: "https://apps.make.com/mcp-client" },
  /**
   * Checked 11 Dec 2026: goose configure → Add Extension → Remote Extension (Streamable HTTP); goose://extension?url=…
   * &type=streamable_http&id=…&name=…; OAuth client IDs obtained automatically by dynamic client registration, callback on
   * 127.0.0.1.
   */
  gooseExtensions: { label: "goose docs: Using extensions", url: "https://goose-docs.ai/docs/getting-started/using-extensions" },
  /**
   * Checked 11 Dec 2026: MCP Servers icon → Configure → Remote Servers: Server Name, Server URL, Transport Type
   * Streamable HTTP; JSON `"type": "streamableHttp"` with `url` and `headers`; `cline mcp` has Authorize OAuth.
   */
  clineMcp: { label: "Cline docs: Configuring MCP servers", url: "https://docs.cline.bot/mcp/configuring-mcp-servers" },
  /**
   * Checked 11 Dec 2026, Pro Exclusive: Install MCP Server, Transport HTTP (Streamable HTTP), URL, OAuth Type Dynamic;
   * HTTP servers with OAuth prompt you to Sign In.
   */
  raycastMcp: { label: "Raycast Manual: Model Context Protocol", url: "https://manual.raycast.com/ai/model-context-protocol" },
  /**
   * Checked 11 Dec 2026: remote servers since 0.3.17; Program tab → Install → Edit mcp.json, Cursor's notation, `url`
   * and `headers`. No OAuth on the page.
   */
  lmstudioMcp: { label: "LM Studio docs: Use MCP servers", url: "https://lmstudio.ai/docs/app/mcp" },
  /**
   * Checked 11 Dec 2026: "uses memory, skills, and connectors from your Claude account"; included with Pro, Max, Ultra and
   * Team; checks with you before actions like sending a sensitive message; iOS, Android, Mac and the web.
   */
  claudeDuet: { label: "Claude: Claude Duet", url: "https://claude.com/product/claude-duet" },
  /** Checked 30 Dec 2026: "Claude Duet supports plugins"; the memory, skills and connectors set up in Claude are there from the first message. */
  claudeDuetStart: { label: "Claude Help: Get started with Claude Duet", url: "https://support.claude.com/en/articles/17631495-get-started-with-claude-duet" },
  /** Checked 30 Dec 2026: an added plugin is turned off or removed from Customize → Plugins. */
  claudePlugins: { label: "Claude docs: Manage installed plugins", url: "https://claude.com/docs/plugins/overview#manage-installed-plugins" },
  /** Checked 11 Dec 2026, 10 Dec 2026 post: out of research preview, every Pro, Max, Ultra and Team plan except in the EEA, the UK and Switzerland. */
  claudeDuetLaunch: { label: "Claude: Claude Duet, now without a waitlist", url: "https://claude.com/resources/articles/claude-duet-waitlist-lifted" },
  /** Checked 11 Dec 2026, 29 Sep 2026 post: dots connect through ChatGPT's plugins. */
  openaiDots: { label: "OpenAI: Introducing dots", url: "https://openai.com/index/introducing-dots/" },
  /** Checked 11 Dec 2026: "Can my dot use plugins I've already set up in ChatGPT…? Yes."; sensitive actions need you. */
  openaiDotsFaq: { label: "OpenAI Help: Dots privacy, security and safety FAQ", url: "https://help.openai.com/articles/20001529" },
  /** Checked 11 Dec 2026: Pro and Plus (rolling out), Business, Enterprise, Edu; reminders and recurring checks under Scheduled. */
  openaiDotsStart: { label: "OpenAI Help: Getting started with your dot", url: "https://help.openai.com/articles/20001530" },
  geminiMcp: { label: "Gemini CLI docs: MCP servers", url: "https://geminicli.com/docs/tools/mcp-server/" },
  /**
   * Checked 29 Dec 2026 in a browser (meta.com answers 400 to scripts): for a service not in the Connector list you ask
   * Muse to create a custom connector and it guides you; Settings → Connectors is only for listed ones. Meta doesn't
   * review custom connectors.
   */
  museConnectors: { label: "Meta Help Center: How Muse works with Connectors", url: "https://www.meta.com/help/superintelligence/1687253048996149/" },
  /** Checked 28 Nov 2026: "a personal AI agent available in the US and Canada". */
  museAvailability: { label: "Meta: The Future Is for Everyone: Muse for Small Business", url: "https://about.fb.com/news/2026/09/introducing-muse-small-business/" },
  /**
   * Checked 28 Nov 2026: auth detected (none, bearer or basic, OAuth 2.1 with dynamic client registration); admin-only,
   * the account owner on Free, Pro and Student. Its path (+ Add Connector → Custom MCP Connector) is older than the app's
   * (Context → Connectors → New connector → Add custom connector, seen in Mistral Vibe on 28 Nov 2026).
   */
  mistralConnectors: { label: "Mistral docs: MCP Connectors", url: "https://docs.mistral.ai/le-chat/knowledge-integrations/connectors/mcp-connectors" },
  /** Checked 28 Nov 2026: Context → Skills → New Skill, with a Title, a Description and the SKILL.md; invoke with /name; Agent Skills format. */
  mistralSkills: { label: "Mistral docs: Reuse work with Skills", url: "https://docs.mistral.ai/vibe/work/skills" },
  enableApis: { label: "Google Workspace: Enable Google Workspace APIs", url: "https://developers.google.com/workspace/guides/enable-apis" },
  refreshExpiry: { label: "Google: Using OAuth 2.0, refresh token expiration", url: "https://developers.google.com/identity/protocols/oauth2#expiration" },
  icypeas: { label: "Icypeas", url: "https://www.icypeas.com" },
  firecrawl: { label: "Firecrawl Alexandria", url: "https://docs.firecrawl.dev/features/alexandria" },
  generect: { label: "Generect API", url: "https://docs.generect.com/api-reference/introduction" },
  /** Checked 28 Nov 2026: a form that removes the person's profile from Icypeas and keeps only a hash, to honour it. */
  icypeasOptOut: { label: "Icypeas: Opt-out", url: "https://www.icypeas.com/opt-out" },
};

/** For /integrations/gmail and /integrations/outlook: what each mail product's own help pages say about mail merge. */
export const mailMergeSources = {
  gmail: { label: "Gmail Help: Send personalized emails with mail merge", url: "https://support.google.com/mail/answer/12921167" },
  word: { label: "Microsoft Support: Use mail merge to send bulk email messages", url: "https://support.microsoft.com/en-us/office/use-mail-merge-to-send-bulk-email-messages-0f123521-20ce-4aa8-8b62-ac211dedefa4" },
};
