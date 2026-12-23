---
name: find-leads
description: "Build a lead list from your ideal customer, with verified emails. Uses the Meerko MCP server."
---

# Find leads

Use the tools of the Meerko MCP server. If they aren't available, ask me to sign in to Meerko first: in Claude Code, open the list of MCP servers, choose Meerko's and authenticate; in Claude, connect Meerko under Customize → Connectors.

Some Meerko tools send real email to real people, delete data for good or change a mailbox's settings, and searching for leads and finding emails spend credits. Ask me before you send, delete or change a mailbox, and never start, approve or send an email I haven't told you to.

Build a Meerko lead list for: the audience I describe (ask me who I sell to if I haven't said).
1. Search with find_leads (type "people"; type "companies" first if the description is mostly about the company). Save results to a new table named after the audience.
2. Find and verify work emails with enrich_rows; call it again while rows remain.
3. Tell me how many leads you saved, how many have verified emails, and show 5 of them. Check my credits with get_workspace first if credits are on, and ask before spending more than 500.
