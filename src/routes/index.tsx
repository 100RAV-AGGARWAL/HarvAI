import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, StatCard, SectionCard, EmptyState } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { QUEUES, fmtDate, fmtDateTime, fnForRole, visibleDocs } from "@/lib/harvai/logic";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  FilePlus2,
  Inbox,
  PenTool,
  Search,
  Upload,
  ClipboardCheck,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";
import type { HarvDocument } from "@/lib/harvai/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — HarvAI Document Governance" },
      {
        name: "description",
        content:
          "Role-based HarvAI dashboard with work queues, SLA status, priority work, alerts and lifecycle quick actions.",
      },
      { property: "og:title", content: "HarvAI Dashboard" },
      {
        property: "og:description",
        content: "Work queues and lifecycle status across Legal, HR, signing, verification and Data Office.",
      },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { currentUser, role, documents, requests, audit, notifications, userName } = useHarv();
  const navigate = useNavigate();
  const docs = visibleDocs(documents, role, currentUser.id);
  const count = (key: string) => docs.filter(QUEUES[key].match).length;
  const goQueue = (queue: string) => navigate({ to: "/documents", search: { queue } });

  const isCreator = role === "Legal Counsel" || role === "HR User";
  const isReviewer = role === "Legal Reviewer" || role === "HR Reviewer";
  const isDataOffice = role === "Data Office User" || role === "Data Office Reviewer";
  const fn = fnForRole(role);

  let cards: { label: string; value: number; queue?: string; tone?: "default" | "warning" | "danger" | "success" | "info" }[] = [];

  if (isCreator) {
    cards = [
      { label: "Drafts", value: count("drafts"), queue: "drafts" },
      { label: "Ready for Review", value: docs.filter((d) => d.status === "Ready for Review").length, queue: "in-review", tone: "info" },
      { label: "Returned for Changes", value: count("returned"), queue: "returned", tone: "danger" },
      { label: "Pending ZS Sign-off", value: count("pending-zs"), queue: "pending-zs", tone: "warning" },
      { label: "Awaiting Client Sign-off", value: count("client-signoff"), queue: "client-signoff", tone: "info" },
      { label: "Client-Signed Copy Uploaded", value: docs.filter((d) => d.status === "Client-Signed Copy Uploaded").length, queue: "signed-copy", tone: "warning" },
      { label: "Ready for Handoff", value: count("ready-handoff"), queue: "ready-handoff", tone: "success" },
      { label: "Handed Off", value: count("handed-off"), queue: "handed-off" },
    ];
  } else if (isReviewer) {
    cards = [
      { label: "Pending Reviews", value: count("review-queue"), queue: "review-queue", tone: "warning" },
      { label: "Reviews Due Today", value: docs.filter((d) => QUEUES["review-queue"].match(d) && d.dueDate <= "2026-07-30").length, queue: "review-queue", tone: "danger" },
      { label: "Returned Documents", value: count("returned"), queue: "returned", tone: "danger" },
      { label: "Pending ZS Sign-off", value: count("pending-zs"), queue: "pending-zs", tone: "info" },
      { label: "Signed-Copy Reviews", value: count("signed-copy"), queue: "signed-copy", tone: "warning" },
      { label: "Escalated Items", value: count("escalated"), queue: "escalated" },
      { label: "Approved This Month", value: docs.filter((d) => d.zsSignature).length, queue: "approved", tone: "success" },
    ];
  } else if (isDataOffice) {
    cards = [
      { label: "New Handoffs", value: documents.filter((d) => d.status === "Handed Off to Data Office").length, tone: "info" },
      { label: "Metadata Incomplete", value: documents.filter((d) => d.handoff && d.metadataCompleteness < 100).length, tone: "warning" },
      { label: "Validation in Progress", value: documents.filter((d) => d.status === "Data Office Validation").length },
      { label: "Duplicate Candidates", value: 2, tone: "warning" },
      { label: "Pending Canonical Review", value: documents.filter((d) => d.status === "Pending Data Office Approval").length },
      { label: "Ready to Publish", value: documents.filter((d) => d.status === "Ready to Publish").length, tone: "success" },
      { label: "Published This Month", value: documents.filter((d) => d.published).length, tone: "success" },
    ];
  } else if (role === "General User" || role === "General User Reviewer") {
    cards = [
      { label: "Draft Requests", value: requests.filter((r) => r.status === "Request Draft").length },
      { label: "Submitted Requests", value: requests.filter((r) => r.status === "Request Submitted").length, tone: "info" },
      { label: "Returned Requests", value: requests.filter((r) => r.status === "Request Returned").length, tone: "danger" },
      { label: "Routed Requests", value: requests.filter((r) => r.status === "Request Routed").length, tone: "success" },
      { label: "Completed Requests", value: requests.filter((r) => r.status === "Request Routed").length, tone: "success" },
    ];
  } else if (role === "Authorized ZS Signatory") {
    cards = [
      { label: "Awaiting My Signature", value: count("pending-zs"), queue: "pending-zs", tone: "warning" },
      { label: "Signed by Me", value: count("zs-signed"), queue: "zs-signed", tone: "success" },
      { label: "Declined", value: 0 },
      { label: "Returned for Correction", value: count("returned"), queue: "returned" },
    ];
  } else {
    cards = [
      { label: "Documents in Flight", value: documents.filter((d) => !d.published).length, tone: "info" },
      { label: "Published Records", value: documents.filter((d) => d.published).length, tone: "success" },
      { label: "Canonical Coverage", value: Math.round((documents.filter((d) => d.canonical).length / documents.length) * 100) },
      { label: "Escalations", value: count("escalated"), tone: "danger" },
      { label: "Audit Events", value: audit.length },
    ];
  }

  const priority = docs
    .filter((d) => !d.published)
    .slice(0, 6);

  const quickActions = [
    isCreator && { label: `Create ${fn} Document`, to: "/create", icon: FilePlus2 },
    (role === "General User" || role === "General User Reviewer") && { label: "Raise Request", to: "/requests/new", icon: FilePlus2 },
    isReviewer && { label: "Start Review", to: "/documents", search: { queue: "review-queue" }, icon: ClipboardCheck },
    role === "Authorized ZS Signatory" && { label: "Open Signature Queue", to: "/documents", search: { queue: "pending-zs" }, icon: PenTool },
    isCreator && { label: "Upload Signed Copy", to: "/documents", search: { queue: "client-signoff" }, icon: Upload },
    isDataOffice && { label: "Open Handoff Inbox", to: "/data-office/inbox", icon: Inbox },
    { label: "Search Repository", to: "/search", icon: Search },
  ].filter(Boolean) as { label: string; to: string; search?: Record<string, string>; icon: typeof Search }[];

  return (
    <div className="pb-12">
      <PageHeader
        title={`Good morning, ${currentUser.name.split(" ")[0]}`}
        description={`${role} workspace · 29 Jul 2026, 09:00`}
        meta={
          <>
            <Pill tone="navy">{role}</Pill>
            {fn && <Pill tone="teal">{fn} function</Pill>}
            <Pill tone="muted">SLA on track: {Math.max(0, docs.length - 2)}/{docs.length}</Pill>
          </>
        }
        actions={quickActions.slice(0, 3).map((a) => (
          <Link key={a.label} to={a.to} search={a.search ?? {}}>
            <Button variant={a.label.startsWith("Create") || a.label.startsWith("Raise") ? "default" : "outline"} size="sm">
              <a.icon className="size-4" />
              {a.label}
            </Button>
          </Link>
        ))}
      />

      <div className="space-y-6 px-6 py-6">
        <div className="grid-stat">
          {cards.map((c) => (
            <StatCard
              key={c.label}
              label={c.label}
              value={c.value}
              tone={c.tone}
              onClick={c.queue ? () => goQueue(c.queue!) : undefined}
            />
          ))}
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <SectionCard
            className="xl:col-span-2"
            title="Priority work"
            description="Ordered by due date and lifecycle urgency."
            actions={
              <Link to="/documents" search={{ queue: "all" }}>
                <Button variant="ghost" size="sm" className="text-xs">
                  View all <ArrowRight className="size-3.5" />
                </Button>
              </Link>
            }
          >
            {priority.length === 0 ? (
              <EmptyState title="No open items" description="Your queues are clear." />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="sticky top-0 bg-card">
                    <TableRow>
                      <TableHead>Document</TableHead>
                      <TableHead>Client / Project</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Owner</TableHead>
                      <TableHead>Due</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {priority.map((d) => (
                      <TableRow key={d.id} className="cursor-pointer" onClick={() => navigate({ to: "/documents/$docId", params: { docId: d.id } })}>
                        <TableCell>
                          <p className="max-w-[280px] truncate text-[13px] font-medium">{d.title}</p>
                          <p className="text-[11px] text-muted-foreground">{d.id} · v{d.version}</p>
                        </TableCell>
                        <TableCell className="text-[12.5px]">
                          {d.client}
                          <span className="block text-[11px] text-muted-foreground">{d.project}</span>
                        </TableCell>
                        <TableCell><StatusBadge status={d.status} /></TableCell>
                        <TableCell className="text-[12.5px]">{userName(d.ownerId)}</TableCell>
                        <TableCell className="text-[12.5px] tabular-nums">{fmtDate(d.dueDate)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </SectionCard>

          <div className="space-y-6">
            <SectionCard title="Alerts">
              <ul className="space-y-3">
                {notifications
                  .filter((n) => n.roles.includes(role))
                  .slice(0, 4)
                  .map((n) => (
                    <li key={n.id}>
                      <Link to={n.link} className="flex gap-2.5 rounded-lg p-2 hover:bg-muted">
                        <AlertTriangle
                          className={
                            n.tone === "danger"
                              ? "mt-0.5 size-4 shrink-0 text-danger"
                              : n.tone === "warning"
                                ? "mt-0.5 size-4 shrink-0 text-warning"
                                : "mt-0.5 size-4 shrink-0 text-info"
                          }
                        />
                        <span>
                          <span className="block text-[13px] font-medium">{n.title}</span>
                          <span className="block text-[11.5px] text-muted-foreground">{n.body}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                {notifications.filter((n) => n.roles.includes(role)).length === 0 && (
                  <p className="text-sm text-muted-foreground">No alerts for this role.</p>
                )}
              </ul>
            </SectionCard>

            <SectionCard title="Quick actions">
              <div className="grid grid-cols-1 gap-2">
                {quickActions.map((a) => (
                  <Link key={a.label} to={a.to} search={a.search ?? {}}>
                    <Button variant="outline" size="sm" className="w-full justify-start">
                      <a.icon className="size-4" />
                      {a.label}
                    </Button>
                  </Link>
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Recent activity">
              <ol className="space-y-3">
                {audit.slice(0, 5).map((e) => (
                  <li key={e.id} className="flex gap-3">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-teal" />
                    <div>
                      <p className="text-[13px] font-medium">{e.action}</p>
                      <p className="text-[11.5px] text-muted-foreground">
                        {e.user} · {e.role} · {fmtDateTime(e.at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </SectionCard>
          </div>
        </div>

        <WorkloadStrip docs={docs} />
      </div>
    </div>
  );
}

function WorkloadStrip({ docs }: { docs: HarvDocument[] }) {
  const stages = [
    { label: "Creation", n: docs.filter((d) => ["Draft", "Returned for Changes"].includes(d.status)).length },
    { label: "Internal review", n: docs.filter((d) => ["Ready for Review", "Under Review", "Escalated"].includes(d.status)).length },
    { label: "ZS sign-off", n: docs.filter((d) => ["Approved for ZS Sign-off", "Pending ZS Sign-off"].includes(d.status)).length },
    { label: "Client sign-off", n: docs.filter((d) => ["ZS Signed", "Submitted for Client Sign-off", "Awaiting Client-Signed Copy"].includes(d.status)).length },
    { label: "Verification", n: docs.filter((d) => ["Client-Signed Copy Uploaded", "Client Sign-off Review"].includes(d.status)).length },
    { label: "Data Office", n: docs.filter((d) => !!d.handoff).length },
  ];
  const max = Math.max(1, ...stages.map((s) => s.n));
  return (
    <SectionCard title="Workload by lifecycle stage" description="Distribution of open work across the governed lifecycle.">
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {stages.map((s) => (
          <div key={s.label}>
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-muted-foreground">{s.label}</span>
              <span className="text-sm font-semibold tabular-nums">{s.n}</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-muted">
              <div className="h-1.5 rounded-full bg-teal" style={{ width: `${(s.n / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}
