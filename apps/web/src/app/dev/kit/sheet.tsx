"use client";

import { ArrowRight, ArrowUpRight, KeyRound, Mail, MoreHorizontal, Pencil, Plus, Send, ShieldCheck, Sparkles, Table2, Trash2, Upload, Webhook } from "lucide-react";
import { useState, type ReactNode } from "react";
import { SidebarContent, type SidebarProps } from "@/components/app/sidebar";
import { SidebarEdge, sidebarWidth, type Drag } from "@/components/app/sidebar-edge";
import { BrandLogo, Logo } from "@/components/ui/brand";
import { Button, ButtonLink, IconButton, linkClass, type ButtonVariant } from "@/components/ui/button";
import { Card, cardBody, CardHead, headLink, IconTile, StatTile } from "@/components/ui/card";
import { Chip, CountBadge, StageChip, StatusChip, type Status } from "@/components/ui/chip";
import { Checkbox, RadioCard, RadioRow, Toggle } from "@/components/ui/choice";
import { CopyField, PromptRow } from "@/components/ui/copy";
import { ConfirmDialog, Dialog, DialogBody, DialogFoot, SidePanel } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { LongText, NumberRange, SearchInput, Select, Textarea, TextInput } from "@/components/ui/field";
import { TagField } from "@/components/ui/tag-field";
import { FileDrop } from "@/components/ui/file-drop";
import { Glow } from "@/components/ui/glow";
import { PageHeading, SectionHeading, StepHeading } from "@/components/ui/heading";
import { Marked, Rule } from "@/components/ui/marks";
import { Menu, MenuDivider, MenuItem } from "@/components/ui/menu";
import { FitRing } from "@/components/ui/meters";
import { AgentHint, Callout, Notice } from "@/components/ui/notice";
import { BulkBar, ListRow, Pagination, Table, TableEmpty, TableHead, Td, Th, Tr } from "@/components/ui/table";
import { Segmented, Tabs } from "@/components/ui/tabs";
import { Toast } from "@/components/ui/toast";
import { connectAgents } from "@/lib/connect-agents";
import { WIDTH, type SidebarSize } from "@/lib/sidebar-state";

const stages = ["new", "contacted", "replied", "meeting", "won", "lost"];
const people = [
  { id: "1", name: "Alex P.", email: "alex@north.example", title: "Head of Growth", company: "North", status: "verified" as Status, fit: 92, stage: "contacted" },
  { id: "2", name: "Sam R.", email: "sam@harbor.example", title: "VP Marketing", company: "Harbor", status: "unverified" as Status, fit: 61, stage: "new" },
  { id: "3", name: "Robin T.", email: "", title: "Growth Manager", company: "Field", status: "not found" as Status, fit: 24, stage: "new" },
];

const workspaces = [
  { id: "1", name: "North", role: "owner" as const, current: true },
  { id: "2", name: "Harbor", role: "owner" as const, current: false },
  { id: "3", name: "Field", role: "member" as const, current: false },
];
const sidebar: SidebarProps = { workspace: "North", workspaces, userEmail: "you@north.example", mailboxNeedsReconnect: false, inboxCount: 3, agents: connectAgents(true), connected: [], credits: { enabled: true, balance: 640 } };
const longName = "North and Harbor Growth Partners International";
const long = {
  ...sidebar,
  workspace: longName,
  workspaces: workspaces.map((w) => (w.current ? { ...w, name: longName } : w)),
  userEmail: "a.very.long.first.and.last.name@north-and-harbor.example",
  mailboxNeedsReconnect: true,
  inboxCount: 120,
};
const sidebars: (SidebarProps & { title: string } & Partial<SidebarSize>)[] = [
  { ...sidebar, title: "Open" },
  { ...sidebar, title: "An AI connected", connected: [{ name: "Claude", brand: "claude" }] },
  { ...long, title: "Long names, a warning, 120 replies" },
  { ...long, title: "The same, narrowest", width: WIDTH.min },
  { ...long, title: "The same, widest", width: WIDTH.max },
  { ...sidebar, title: "Self-hosted, API key", agents: connectAgents(false), workspace: "Self-hosted", workspaces: [{ ...workspaces[0], name: "Self-hosted" }], userEmail: null, inboxCount: 0, credits: { enabled: false, balance: null } },
  { ...sidebar, title: "Rail", collapsed: true },
  { ...sidebar, title: "Rail, warning", collapsed: true, mailboxNeedsReconnect: true, inboxCount: 120 },
];

/** One sidebar in a box; its edge resizes it here, without saving. */
function SidebarSample({ title, collapsed = false, width = WIDTH.initial, ...props }: SidebarProps & { title: string } & Partial<SidebarSize>) {
  const [size, setSize] = useState<SidebarSize>({ collapsed, width });
  const [drag, setDrag] = useState<Drag>(null);
  return (
    <figure style={{ width: sidebarWidth(size) }} className="flex flex-col gap-2">
      <div className="relative">
        <div className="relative isolate flex h-[600px] flex-col overflow-hidden rounded-kit-lg border border-kit-line">
          <Glow />
          <SidebarContent {...props} at="/app/leads" collapsed={size.collapsed} />
        </div>
        <SidebarEdge size={size} onSize={setSize} drag={drag} onDrag={setDrag} />
      </div>
      <figcaption className="text-[13px] text-kit-muted">{title}</figcaption>
    </figure>
  );
}

function Section({ title, from, children }: { title: string; from: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <SectionHeading title={title} note={from} />
      {children}
    </section>
  );
}
const line = "flex flex-wrap items-center gap-3";
const grid = "grid gap-4 sm:grid-cols-2 lg:grid-cols-4";

export function KitSheet() {
  const [on, setOn] = useState(true);
  const [tab, setTab] = useState("all");
  const [who, setWho] = useState("people");
  const [picked, setPicked] = useState<string[]>(["1"]);
  const [open, setOpen] = useState<"dialog" | "delete" | "panel" | null>(null);
  const [toast, setToast] = useState<"success" | "error" | null>(null);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div className="light relative isolate min-h-dvh bg-white font-sans text-kit-text">
      <Glow edgeAt="240px" />
      <main className="mx-auto flex max-w-[1200px] flex-col gap-14 px-4 py-8 sm:px-8">
        <Logo />
        <PageHeading
          eyebrow={<a href="#top">Leads</a>}
          title="Growth teams, Spain"
          meta="8 rows · 7 columns"
          actions={
            <>
              <Button icon={<Sparkles />}>Find &amp; verify emails</Button>
              <Button variant="secondary" icon={<Plus />}>
                Add lead
              </Button>
              <Button variant="primary" marked icon={<Send />}>
                New sequence
              </Button>
            </>
          }
        />

        <Section title="Buttons" from="ui/button">
          {(["lg", "md", "sm"] as const).map((size) => (
            <div key={size} className={line}>
              {(["primary", "accent", "filled", "secondary", "outline", "ghost", "danger", "dangerGhost"] as ButtonVariant[]).map((v) => (
                <Button key={v} variant={v} size={size}>
                  {v}
                </Button>
              ))}
              <IconButton size={size} label="Delete" icon={<Trash2 />} />
            </div>
          ))}
          <div className={line}>
            {(["primary", "accent", "secondary", "outline", "ghost", "danger"] as ButtonVariant[]).map((v) => (
              <Button key={v} variant={v} disabled icon={<Send />}>
                Disabled
              </Button>
            ))}
          </div>
          <div className={line}>
            {(["primary", "accent", "secondary", "outline", "ghost", "danger"] as ButtonVariant[]).map((v) => (
              <Button key={v} variant={v} loading icon={<Send />}>
                Sending…
              </Button>
            ))}
          </div>
          <div className={line}>
            <ButtonLink href="#top" variant="primary" trailing={<ArrowRight />}>
              Get Pro
            </ButtonLink>
            <ButtonLink href="#top" variant="accent" marked trailing={<ArrowRight />}>
              Continue
            </ButtonLink>
            <ButtonLink href="#top" variant="accent" icon={<ArrowUpRight />}>
              Connect Claude to Meerko
            </ButtonLink>
            <ButtonLink href="#top" icon={<BrandLogo brand="chatgpt" />}>
              Connect ChatGPT to Meerko
            </ButtonLink>
            <a href="#top" className={linkClass}>
              See full pricing <ArrowRight />
            </a>
          </div>
          <div className="max-w-[420px]">
            <Button variant="primary" full marked icon={<BrandLogo brand="google" />}>
              Continue with Google
            </Button>
          </div>
        </Section>

        <Section title="Fields" from="ui/field · ui/tag-field · ui/file-drop">
          <div className={grid}>
            <TextInput label="Company" placeholder="yourcompany.com" />
            <TextInput label="Job title" defaultValue="Head of Growth" hint="As it reads on LinkedIn." />
            <TextInput label="API key" placeholder="Paste the key" icon={<KeyRound />} />
            <NumberRange label="Company size" min={{ name: "min", defaultValue: 2, label: "Minimum headcount" }} max={{ name: "max", defaultValue: 50, label: "Maximum headcount" }} />
            <TextInput label="Email (required)" defaultValue="alex@" error="Enter a full email address." />
            <TextInput label="Disabled" defaultValue="Can't change this" disabled />
            <SearchInput label="Search" placeholder="Search leads" />
            <Select label="Stage" defaultValue="contacted">
              {stages.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
            <Select label="Stage" error="Pick a stage.">
              <option value="">Choose…</option>
            </Select>
            <Select label="Stage" disabled>
              <option>contacted</option>
            </Select>
          </div>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <TagField name="titles" label="Job titles" add="Add a title" placeholder="Founder, Owner" hint="Enter or a comma adds one." />
            <TagField name="countries" label="Countries" add="Add a country" defaultValue={["Spain", "Sapin"]} error={'"Sapin" isn\'t a country we know.'} isWrong={(c) => c === "Sapin"} />
            <TagField name="stages" label="A long list" add="Add one" defaultValue={Array.from({ length: 21 }, (_, i) => `Entry ${i + 1}`)} />
            <TagField name="off" label="Disabled" add="Add one" defaultValue={["Spain"]} disabled />
            <LongText label="In one line" defaultValue="One line that wraps and grows, so a long sentence is all in sight, however much there is to say about it" />
            <Textarea label="Brief" placeholder="Write here" hint="What your AI should know." />
            <Textarea label="Brief" defaultValue="Too long" error="Keep it under 500 characters." />
            <FileDrop name="csv" title="Choose a CSV file" hint="header row · up to 10,000 rows" accept=".csv" />
            <FileDrop name="csv2" title="Choose a CSV file" hint="header row · up to 10,000 rows" accept=".csv" error="That file has no header row." />
          </div>
        </Section>

        <Section title="Choices" from="ui/choice · ui/tabs">
          <div className={`${line} gap-x-8`}>
            <Checkbox defaultChecked>Select row</Checkbox>
            <Checkbox>Select row</Checkbox>
            <Checkbox disabled>Disabled</Checkbox>
            <Checkbox disabled defaultChecked>
              Disabled
            </Checkbox>
            <Checkbox aria-invalid>Error</Checkbox>
            <Toggle on={on} onClick={() => setOn(!on)} label="Sending">
              {on ? "Sending on" : "Paused"}
            </Toggle>
            <Toggle on={false} disabled onClick={() => {}} label="Off, disabled">
              Disabled
            </Toggle>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <RadioRow name="row" value="a" defaultChecked icon={<Webhook />} hint="fastest">
                Option
              </RadioRow>
              <RadioRow name="row" value="b" icon={<Webhook />}>
                Option
              </RadioRow>
              <RadioRow name="row" value="c" icon={<Webhook />} disabled>
                Disabled
              </RadioRow>
            </Card>
            <div className="flex flex-col gap-2.5">
              <RadioCard name="card" value="a" defaultChecked note="everything in this workspace">
                Full access
              </RadioCard>
              <RadioCard name="card" value="b" note="reads replies, writes drafts, sends nothing">
                Drafts only
              </RadioCard>
              <RadioCard name="pick" value="a" accent defaultChecked icon={<BrandLogo brand="gmail" size={20} />} note="Sign in with Google. One click.">
                Gmail or Google Workspace
              </RadioCard>
              <RadioCard name="pick" value="b" accent disabled icon={<Mail />} note="Not available here.">
                Any other mailbox
              </RadioCard>
            </div>
          </div>
          <Tabs label="Stage" value={tab} onChange={setTab} items={[{ value: "all", label: "All", count: 120 }, ...stages.map((s, i) => ({ value: s, label: s, count: 62 - i * 10 }))]} />
          <Segmented
            name="who"
            label="Search for"
            value={who}
            onChange={setWho}
            options={[
              { value: "people", label: "People" },
              { value: "companies", label: "Companies" },
            ]}
          />
        </Section>

        <Section title="Chips and meters" from="ui/chip · ui/meters">
          <div className={line}>
            {(["verified", "not found", "unverified", "probable", "bounces", "waiting for approval", "sent", "replied", "needs reconnecting"] as Status[]).map((s) => (
              <StatusChip key={s} status={s} />
            ))}
            <StageChip stage="contacted" />
            <Chip tone="note">paused</Chip>
            <Chip tone="success">sending</Chip>
          </div>
          <div className={line}>
            {[92, 61, 40, 24, 0].map((n) => (
              <FitRing key={n} score={n} />
            ))}
            <CountBadge>3</CountBadge>
            <CountBadge>128</CountBadge>
          </div>
        </Section>

        <Section title="Table" from="ui/table">
          <Card className="hidden sm:block">
            {picked.length > 0 && (
              <BulkBar
                count={picked.length}
                end={
                  <Button variant="dangerGhost" size="sm" icon={<Trash2 />}>
                    Delete
                  </Button>
                }
              >
                Move to
                {stages.map((s) => (
                  <Button key={s} size="sm">
                    {s}
                  </Button>
                ))}
              </BulkBar>
            )}
            <Table label="Leads" minWidth={860}>
              <TableHead>
                <Th className="w-10">
                  <Checkbox aria-label="Select all" checked={picked.length === people.length} onChange={() => setPicked(picked.length === people.length ? [] : people.map((p) => p.id))} />
                </Th>
                <Th>Fit</Th>
                <Th>Name</Th>
                <Th>Title</Th>
                <Th>Company</Th>
                <Th>Email</Th>
                <Th>Stage</Th>
              </TableHead>
              <tbody>
                {people.map((p) => (
                  <Tr key={p.id} selected={picked.includes(p.id)} onOpen={() => setOpen("panel")}>
                    <Td onClick={(e) => e.stopPropagation()}>
                      <Checkbox aria-label={`Select ${p.name}`} checked={picked.includes(p.id)} onChange={() => toggle(p.id)} />
                    </Td>
                    <Td>
                      <FitRing score={p.fit} />
                    </Td>
                    <Td sub={p.email || "—"}>{p.name}</Td>
                    <Td>{p.title}</Td>
                    <Td>{p.company}</Td>
                    <Td>
                      <StatusChip status={p.status} />
                    </Td>
                    <Td>
                      <StageChip stage={p.stage} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
          <Pagination page={1} pages={3} next="#top" />
          <Card>
            <Table label="An empty table">
              <tbody>
                <TableEmpty colSpan={1}>No rows at this stage.</TableEmpty>
              </tbody>
            </Table>
          </Card>
          <Card className="max-w-[390px]">
            {["Growth teams, Spain", "A table with a much longer name that wraps"].map((t, i) => (
              <ListRow
                key={t}
                icon={<IconTile icon={Table2} size={32} />}
                title={t}
                sub={i ? "18 Dec" : undefined}
                value={8}
                href="#top"
                selected={i === 1}
                actions={
                  <>
                    <IconButton label="Rename" icon={<Pencil />} />
                    <IconButton label="Delete" icon={<Trash2 />} />
                  </>
                }
              />
            ))}
          </Card>
        </Section>

        <Section title="Cards" from="ui/card">
          <div className={grid}>
            <Card className="lg:col-span-2">
              <CardHead title="Pipeline">
                <a href="#top" className={headLink}>
                  View all
                </a>
              </CardHead>
              <div className={`${cardBody} text-kit-muted`}>Card content goes here.</div>
            </Card>
            <StatTile label="Needs you" value={3} note="replies waiting" href="#top" />
            <StatTile label="Reply rate" value="7.4%" />
          </div>
        </Section>

        <Section title="Headings and marks" from="ui/heading · ui/marks">
          <div className="max-w-[760px]">
            <StepHeading label="Step 1 of 7" title="Where did you find us?" sub="One pick. It tells us where people like you hear about Meerko." />
          </div>
          <Marked>Marked content</Marked>
          <Rule />
        </Section>

        <Section title="Notices" from="ui/notice · ui/copy">
          <Notice title="Title">What is happening and what to do.</Notice>
          <Notice tone="waiting" title="2 emails wait for your approval" action={<a href="#top">Review</a>}>
            Nothing is sent until you approve.
          </Notice>
          <Notice tone="success">17 emails verified.</Notice>
          <Notice tone="error" title="Mailbox needs reconnecting">
            Sending is paused until you do.
          </Notice>
          <div className="grid gap-4 sm:grid-cols-2">
            <Callout label="Shown once" title="Copy this key now.">
              You won&apos;t see it again.
            </Callout>
            <Callout tone="waiting" label="Waiting for you" title="Approve the first emails.">
              Nothing is sent before that.
            </Callout>
            <Callout tone="success" label="Done" title="Claude signed in to Meerko just now.">
              Meerko noticed the connection. You can continue.
            </Callout>
            <Callout tone="error" label="Google said no" title="Meerko didn't get permission to send.">
              Google said: access_denied. Try connecting again.
            </Callout>
            <Callout icon={ShieldCheck}>A note to read before you go on.</Callout>
            <AgentHint command="find 50 fintech CTOs in Spain">Or ask your AI.</AgentHint>
            <CopyField label="MCP address" value="https://api.example/mcp" />
            <PromptRow text="Show me my Meerko workspace and what to do next." />
          </div>
        </Section>

        <Section title="Dialog, panel, menu, toast" from="ui/dialog · ui/menu · ui/toast">
          <div className={line}>
            <Button onClick={() => setOpen("dialog")}>Dialog</Button>
            <Button onClick={() => setOpen("delete")}>Dialog, destructive</Button>
            <Button onClick={() => setOpen("panel")}>Side panel</Button>
            <Menu trigger="Menu" align="start">
              <MenuItem checked>North</MenuItem>
              <MenuItem checked={false}>Harbor</MenuItem>
              <MenuDivider />
              <MenuItem icon={<Plus />}>New workspace</MenuItem>
              <MenuItem icon={<Trash2 />} danger>
                Delete
              </MenuItem>
              <MenuDivider />
              <MenuItem icon={<BrandLogo brand="claude" />} href="/integrations" newTab>
                Opens a new tab
              </MenuItem>
            </Menu>
            <Menu trigger={<MoreHorizontal />} label="More" variant="ghost" align="start">
              <MenuItem icon={<Pencil />}>Rename</MenuItem>
              <MenuItem icon={<Send />} disabled>
                Disabled
              </MenuItem>
            </Menu>
            <Button onClick={() => setToast("success")}>Toast</Button>
            <Button onClick={() => setToast("error")}>Toast, error</Button>
          </div>
        </Section>

        <Section title="Empty states" from="ui/empty-state">
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <EmptyState
                title="No tables yet"
                actions={
                  <>
                    <Button variant="primary">Find leads</Button>
                    <Button icon={<Upload />}>Import CSV</Button>
                  </>
                }
              >
                Find leads, import a CSV, or ask your AI to build a table for you.
              </EmptyState>
            </Card>
            <Card>
              <EmptyState icon={Mail} title="No leads yet">
                Ask your AI to find leads and they&apos;ll land here.
              </EmptyState>
            </Card>
          </div>
        </Section>

        <Section title="Sidebar" from="app/sidebar · app/sidebar-edge · app/workspace-switcher · app/connect-menu · app/account-menu · ui/tooltip">
          <div className="flex flex-wrap gap-4">
            {sidebars.map((s) => (
              <SidebarSample key={s.title} {...s} />
            ))}
          </div>
        </Section>
      </main>

      {open === "dialog" && (
        <Dialog title="Import CSV" onClose={() => setOpen(null)}>
          <form method="dialog">
            <DialogBody>
              <p>Choose a CSV file. Each row becomes a lead in a new table.</p>
              <TextInput label="Table name" placeholder="Defaults to the file name" />
            </DialogBody>
            <DialogFoot>
              <Button variant="ghost" onClick={() => setOpen(null)}>
                Cancel
              </Button>
              <Button variant="primary" icon={<Upload />} onClick={() => setOpen(null)}>
                Import
              </Button>
            </DialogFoot>
          </form>
        </Dialog>
      )}
      {open === "delete" && (
        <ConfirmDialog title="Delete this table?" confirm="Delete" onClose={() => setOpen(null)} onConfirm={() => setToast("success")}>
          It and its 8 leads go for good.
        </ConfirmDialog>
      )}
      {open === "panel" && (
        <SidePanel title="Alex P." subtitle="Head of Growth, North" avatar="AP" extra={<StageChip stage="contacted" />} onClose={() => setOpen(null)}>
          Panel content goes here.
        </SidePanel>
      )}
      {toast && (
        <Toast key={toast} tone={toast} onClose={() => setToast(null)} action={toast === "success" ? { label: "Undo", onClick: () => setToast(null) } : undefined}>
          {toast === "success" ? "17 emails verified. Misses cost nothing." : "The import failed. Try again."}
        </Toast>
      )}
    </div>
  );
}
