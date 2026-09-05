import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, SectionCard, Field } from "@/components/harvai/Primitives";
import { Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/harvai/ActionButton";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  USERS,
  LEGAL_DOC_TYPES,
  HR_DOC_TYPES,
  CONFIDENTIALITY,
  JURISDICTIONS,
  CLIENTS,
  PROJECTS,
} from "@/lib/harvai/data";
import { ROLE_GROUPS } from "@/lib/harvai/nav";
import { LIFECYCLE, can, fnForRole } from "@/lib/harvai/logic";
import { ShieldAlert } from "lucide-react";

const TABS = [
  "users",
  "roles",
  "mapping",
  "signatory",
  "doctypes",
  "metadata",
  "workflow",
  "reference",
  "audit",
] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/admin")({
  validateSearch: (search: Record<string, unknown>) => ({
    tab: (TABS as readonly string[]).includes(String(search.tab))
      ? (search.tab as Tab)
      : ("users" as Tab),
  }),
  head: () => ({
    meta: [
      { title: "Administration — HarvAI" },
      {
        name: "description",
        content:
          "Manage users, roles, reviewer mapping, signatory permissions, document types, metadata and workflow configuration.",
      },
      { property: "og:title", content: "HarvAI Administration Console" },
      {
        property: "og:description",
        content: "Platform Administrator controls for access, configuration and reference data.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { role, logAudit } = useHarv();
  const isAdmin = can(role, "admin");
  const [mandatory, setMandatory] = useState<Record<string, boolean>>({
    Client: true,
    "Document type": true,
    "Effective date": true,
    "Retention class": false,
  });

  const save = (what: string) => {
    if (!isAdmin) return toast.error("Only a Platform Administrator can change configuration");
    logAudit({ action: `Configuration updated — ${what}` });
    toast.success(`${what} saved`);
  };

  return (
    <div className="pb-12">
      <PageHeader
        title="Administration"
        description="Access control, document configuration and reference data for the HarvAI platform."
        meta={
          !isAdmin ? (
            <Pill tone="warning">
              <ShieldAlert className="size-3" /> Read-only for your role
            </Pill>
          ) : undefined
        }
      />
      <div className="px-6 py-6">
        <Tabs value={tab} onValueChange={(v) => navigate({ search: { tab: v as Tab } })}>
          <TabsList className="flex h-auto flex-wrap justify-start">
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="roles">Roles</TabsTrigger>
            <TabsTrigger value="mapping">Reviewer mapping</TabsTrigger>
            <TabsTrigger value="signatory">Signatory permissions</TabsTrigger>
            <TabsTrigger value="doctypes">Document types</TabsTrigger>
            <TabsTrigger value="metadata">Metadata</TabsTrigger>
            <TabsTrigger value="workflow">Workflow</TabsTrigger>
            <TabsTrigger value="reference">Reference data</TabsTrigger>
            <TabsTrigger value="audit">Audit config</TabsTrigger>
          </TabsList>

          <TabsContent value="users" className="mt-5">
            <SectionCard title="Users" description={`${USERS.length} provisioned accounts`}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Function</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {USERS.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <p className="text-[13px] font-medium">{u.name}</p>
                        <p className="text-[11.5px] text-muted-foreground">{u.email}</p>
                      </TableCell>
                      <TableCell className="text-[12.5px]">{u.role}</TableCell>
                      <TableCell className="text-[12.5px]">{fnForRole(u.role) ?? "—"}</TableCell>
                      <TableCell>
                        <Pill tone="success">Active</Pill>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </SectionCard>
          </TabsContent>

          <TabsContent value="roles" className="mt-5">
            <div className="grid gap-4 md:grid-cols-2">
              {ROLE_GROUPS.map((g) => (
                <SectionCard key={g.label} title={g.label}>
                  <ul className="space-y-2">
                    {g.roles.map((r) => (
                      <li
                        key={r}
                        className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-[12.5px]"
                      >
                        <span>{r}</span>
                        <Pill tone="muted">{USERS.filter((u) => u.role === r).length} users</Pill>
                      </li>
                    ))}
                  </ul>
                </SectionCard>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="mapping" className="mt-5">
            <SectionCard
              title="Reviewer mapping"
              description="Makers are never permitted to review their own documents."
            >
              <dl className="grid gap-4 sm:grid-cols-2">
                <Field label="Legal Counsel → reviewer" value="Legal Reviewer pool (round robin)" />
                <Field label="HR User → reviewer" value="HR Reviewer pool (round robin)" />
                <Field label="Business request → reviewer" value="General User Reviewer" />
                <Field label="Escalation path" value="Function head, then Leadership / Audit" />
              </dl>
              <ActionButton
                size="sm"
                className="mt-4"
                onAction={() => save("Reviewer mapping")}
                pendingLabel="Saving..."
              >
                Save mapping
              </ActionButton>
            </SectionCard>
          </TabsContent>

          <TabsContent value="signatory" className="mt-5">
            <SectionCard
              title="Signatory permissions"
              description="Only authorized ZS signatories may apply a digital signature."
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Signatory</TableHead>
                    <TableHead>Scope</TableHead>
                    <TableHead>Limit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {USERS.filter((u) => u.role === "Authorized ZS Signatory").map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="text-[12.5px]">{u.name}</TableCell>
                      <TableCell className="text-[12.5px]">All Legal and HR documents</TableCell>
                      <TableCell className="text-[12.5px]">Unlimited</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <ActionButton
                size="sm"
                className="mt-4"
                onAction={() => save("Signatory permissions")}
                pendingLabel="Saving..."
              >
                Save permissions
              </ActionButton>
            </SectionCard>
          </TabsContent>

          <TabsContent value="doctypes" className="mt-5">
            <div className="grid gap-4 md:grid-cols-2">
              <SectionCard title="Legal document types">
                <ul className="flex flex-wrap gap-1.5">
                  {LEGAL_DOC_TYPES.map((t) => (
                    <li key={t}>
                      <Pill tone="muted">{t}</Pill>
                    </li>
                  ))}
                </ul>
              </SectionCard>
              <SectionCard title="HR document types">
                <ul className="flex flex-wrap gap-1.5">
                  {HR_DOC_TYPES.map((t) => (
                    <li key={t}>
                      <Pill tone="muted">{t}</Pill>
                    </li>
                  ))}
                </ul>
              </SectionCard>
            </div>
          </TabsContent>

          <TabsContent value="metadata" className="mt-5">
            <SectionCard
              title="Metadata configuration"
              description="Toggle mandatory repository fields."
            >
              <ul className="space-y-2.5">
                {Object.keys(mandatory).map((f) => (
                  <li
                    key={f}
                    className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                  >
                    <span className="text-[12.5px]">{f}</span>
                    <Switch
                      checked={mandatory[f]}
                      onCheckedChange={(v) => setMandatory((p) => ({ ...p, [f]: v }))}
                    />
                  </li>
                ))}
              </ul>
              <ActionButton
                size="sm"
                className="mt-4"
                onAction={() => save("Metadata configuration")}
                pendingLabel="Saving..."
              >
                Save metadata rules
              </ActionButton>
            </SectionCard>
          </TabsContent>

          <TabsContent value="workflow" className="mt-5">
            <SectionCard
              title="Workflow configuration"
              description="Ten-stage governed lifecycle. Stages cannot be skipped."
            >
              <ol className="space-y-2">
                {LIFECYCLE.map((s, i) => (
                  <li
                    key={s}
                    className="flex items-center gap-3 rounded-lg border border-border px-3 py-2 text-[12.5px]"
                  >
                    <span className="flex size-6 items-center justify-center rounded-full bg-muted text-[11px] font-semibold">
                      {i + 1}
                    </span>
                    {s}
                  </li>
                ))}
              </ol>
            </SectionCard>
          </TabsContent>

          <TabsContent value="reference" className="mt-5">
            <div className="grid gap-4 md:grid-cols-2">
              <SectionCard title="Clients">
                <ul className="flex flex-wrap gap-1.5">
                  {CLIENTS.map((c) => (
                    <li key={c}>
                      <Pill tone="muted">{c}</Pill>
                    </li>
                  ))}
                </ul>
              </SectionCard>
              <SectionCard title="Projects">
                <ul className="flex flex-wrap gap-1.5">
                  {PROJECTS.map((c) => (
                    <li key={c}>
                      <Pill tone="muted">{c}</Pill>
                    </li>
                  ))}
                </ul>
              </SectionCard>
              <SectionCard title="Confidentiality">
                <ul className="flex flex-wrap gap-1.5">
                  {CONFIDENTIALITY.map((c) => (
                    <li key={c}>
                      <Pill tone="muted">{c}</Pill>
                    </li>
                  ))}
                </ul>
              </SectionCard>
              <SectionCard title="Jurisdictions">
                <ul className="flex flex-wrap gap-1.5">
                  {JURISDICTIONS.map((c) => (
                    <li key={c}>
                      <Pill tone="muted">{c}</Pill>
                    </li>
                  ))}
                </ul>
              </SectionCard>
            </div>
          </TabsContent>

          <TabsContent value="audit" className="mt-5">
            <SectionCard
              title="Audit configuration"
              description="Audit records are immutable; only retention is configurable."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    Retention (years)
                  </label>
                  <Input defaultValue="10" className="mt-1.5" />
                </div>
                <div>
                  <label className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    Export format
                  </label>
                  <Input defaultValue="CSV" className="mt-1.5" />
                </div>
              </div>
              <ActionButton
                size="sm"
                className="mt-4"
                onAction={() => save("Audit configuration")}
                pendingLabel="Saving..."
              >
                Save audit settings
              </ActionButton>
            </SectionCard>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
