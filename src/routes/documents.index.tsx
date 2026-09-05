import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, EmptyState } from "@/components/harvai/Primitives";
import { StatusBadge } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { QUEUES, can, fmtDate, visibleDocs } from "@/lib/harvai/logic";
import { Search } from "lucide-react";

export const Route = createFileRoute("/documents/")({
  validateSearch: (search: Record<string, unknown>) => ({
    queue: typeof search.queue === "string" ? search.queue : "all",
  }),
  head: () => ({
    meta: [
      { title: "Work Queues — HarvAI" },
      {
        name: "description",
        content:
          "Filterable HarvAI work queues across drafting, review, sign-off, verification and handoff.",
      },
      { property: "og:title", content: "HarvAI Work Queues" },
      {
        property: "og:description",
        content: "Track every document through the governed lifecycle.",
      },
    ],
  }),
  component: DocumentsQueue,
});

function DocumentsQueue() {
  const { queue } = Route.useSearch();
  const { documents, role, currentUser, userName } = useHarv();
  const navigate = useNavigate();
  const [term, setTerm] = useState("");
  const [type, setType] = useState("all");

  const config = QUEUES[queue] ?? QUEUES.all;
  const rows = useMemo(() => {
    const base = visibleDocs(documents, role, currentUser.id).filter(config.match);
    return base.filter(
      (d) =>
        (type === "all" || d.docType === type) &&
        (term === "" ||
          [d.title, d.id, d.client, d.project, d.counterparty]
            .join(" ")
            .toLowerCase()
            .includes(term.toLowerCase())),
    );
  }, [documents, role, currentUser.id, config, term, type]);

  const types = Array.from(
    new Set(visibleDocs(documents, role, currentUser.id).map((d) => d.docType)),
  );

  const nextAction = (docId: string) => {
    const d = documents.find((x) => x.id === docId)!;
    if (can(role, "approveLink", d, currentUser.id))
      return { label: "Review link", to: "/documents/$docId" };
    if (can(role, "review", d, currentUser.id)) return { label: "Review", to: "/review/$docId" };
    if (can(role, "sign", d, currentUser.id)) return { label: "Sign", to: "/sign/$docId" };
    if (can(role, "verify", d)) return { label: "Verify", to: "/verify/$docId" };
    if (can(role, "handoff", d)) return { label: "Handoff", to: "/handoff/$docId" };
    if (can(role, "publishDirect", d)) return { label: "Publish", to: "/publish/$docId" };
    if (can(role, "submitClient", d) || can(role, "uploadSigned", d))
      return { label: "Client sign-off", to: "/client-signoff/$docId" };
    if (can(role, "edit", d)) return { label: "Edit", to: "/editor/$docId" };
    return { label: "Open", to: "/documents/$docId" };
  };

  return (
    <div className="pb-12">
      <PageHeader
        title={config.label}
        description={config.description}
        actions={
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Filter documents"
                className="h-9 w-56 pl-8"
              />
            </div>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger className="h-9 w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All document types</SelectItem>
                {types.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      <div className="px-6 py-6">
        {rows.length === 0 ? (
          <EmptyState
            title="Nothing in this queue"
            description="Items appear here as documents move through the governed lifecycle."
            action={
              <Link to="/">
                <Button variant="outline" size="sm">
                  Back to dashboard
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
            <div className="max-h-[70vh] overflow-auto">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-surface">
                  <TableRow>
                    <TableHead>Document</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Client / Project</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Reviewer</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Due</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((d) => {
                    const a = nextAction(d.id);
                    return (
                      <TableRow key={d.id}>
                        <TableCell>
                          <Link
                            to="/documents/$docId"
                            params={{ docId: d.id }}
                            className="text-[13px] font-medium hover:underline"
                          >
                            {d.title}
                          </Link>
                          <p className="text-[11px] text-muted-foreground">
                            {d.id} · v{d.version} · {d.fn}
                          </p>
                        </TableCell>
                        <TableCell className="text-[12.5px]">{d.docType}</TableCell>
                        <TableCell className="text-[12.5px]">
                          {d.client}
                          <span className="block text-[11px] text-muted-foreground">
                            {d.project} · {d.projectCode}
                          </span>
                        </TableCell>
                        <TableCell className="text-[12.5px]">{userName(d.ownerId)}</TableCell>
                        <TableCell className="text-[12.5px]">{userName(d.reviewerId)}</TableCell>
                        <TableCell>
                          <StatusBadge status={d.status} />
                        </TableCell>
                        <TableCell className="text-[12.5px] tabular-nums">
                          {fmtDate(d.dueDate)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Link to="/documents/$docId" params={{ docId: d.id }}>
                              <Button size="sm" variant="outline">
                                Open record
                              </Button>
                            </Link>
                            <Button
                              size="sm"
                              variant={a.label === "Open" ? "ghost" : "default"}
                              onClick={() => navigate({ to: a.to, params: { docId: d.id } })}
                            >
                              {a.label}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
