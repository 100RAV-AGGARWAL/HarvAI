import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, SectionCard, EmptyState, StatCard } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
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
import { fmtDate } from "@/lib/harvai/logic";
import { Search as SearchIcon, Sparkles } from "lucide-react";

export const Route = createFileRoute("/search")({
  head: () => ({
    meta: [
      { title: "Repository Search & Insights — HarvAI" },
      {
        name: "description",
        content:
          "Search the HarvAI document repository by client, project, counterparty, type and lifecycle status, with AI-generated insights.",
      },
      { property: "og:title", content: "HarvAI Repository Search" },
      { property: "og:description", content: "Find canonical records and lifecycle documents across Legal and HR." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RepositorySearch,
});

function RepositorySearch() {
  const { documents, userName } = useHarv();
  const [term, setTerm] = useState("");
  const [client, setClient] = useState("all");
  const [type, setType] = useState("all");
  const [scope, setScope] = useState("all");

  const clients = Array.from(new Set(documents.map((d) => d.client)));
  const types = Array.from(new Set(documents.map((d) => d.docType)));

  const rows = useMemo(
    () =>
      documents
        .filter((d) => client === "all" || d.client === client)
        .filter((d) => type === "all" || d.docType === type)
        .filter((d) =>
          scope === "all"
            ? true
            : scope === "canonical"
              ? d.canonical
              : scope === "published"
                ? d.published
                : !d.published,
        )
        .filter(
          (d) =>
            term === "" ||
            [d.title, d.id, d.client, d.project, d.counterparty, d.docType]
              .join(" ")
              .toLowerCase()
              .includes(term.toLowerCase()),
        ),
    [documents, client, type, scope, term],
  );

  const insights = [
    `${rows.length} records match the current filter across ${new Set(rows.map((r) => r.client)).size} clients.`,
    `${rows.filter((r) => r.canonical).length} canonical records; ${rows.filter((r) => !r.published).length} still in an active lifecycle stage.`,
    `Most common document type in this result set: ${
      types
        .map((t) => ({ t, n: rows.filter((r) => r.docType === t).length }))
        .sort((a, b) => b.n - a.n)[0]?.t ?? "—"
    }.`,
  ];

  return (
    <div className="pb-12">
      <PageHeader
        title="Repository Search and Insights"
        description="Search across every document HarvAI governs — drafts in flight, signed originals and canonical repository records."
        meta={
          <>
            <Pill tone="navy">{documents.length} indexed</Pill>
            <Pill tone="success">{documents.filter((d) => d.canonical).length} canonical</Pill>
          </>
        }
      />

      <div className="space-y-6 px-6 py-6">
        <div className="grid gap-3 md:grid-cols-[1fr_auto_auto_auto]">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Search by title, ID, client, project or counterparty"
              className="h-9 pl-8"
            />
          </div>
          <Filter value={client} onChange={setClient} options={["all", ...clients]} allLabel="All clients" />
          <Filter value={type} onChange={setType} options={["all", ...types]} allLabel="All types" />
          <Select value={scope} onValueChange={setScope}>
            <SelectTrigger className="h-9 w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All records</SelectItem>
              <SelectItem value="canonical">Canonical only</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="inflight">In lifecycle</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid-stat">
          <StatCard label="Results" value={rows.length} />
          <StatCard label="Canonical" value={rows.filter((r) => r.canonical).length} tone="success" />
          <StatCard label="Published" value={rows.filter((r) => r.published).length} tone="info" />
          <StatCard label="In flight" value={rows.filter((r) => !r.published).length} tone="warning" />
        </div>

        <SectionCard
          title="AI insights"
          description="Generated from the current result set."
          actions={<Sparkles className="size-4 text-teal" />}
        >
          <ul className="space-y-2">
            {insights.map((i) => (
              <li key={i} className="flex gap-2 text-[13px] text-foreground">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-teal" />
                {i}
              </li>
            ))}
          </ul>
        </SectionCard>

        {rows.length === 0 ? (
          <EmptyState title="No matching records" description="Try broadening your filters or search term." />
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
            <Table>
              <TableHeader className="bg-surface">
                <TableRow>
                  <TableHead>Record</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Client / Project</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Effective</TableHead>
                  <TableHead className="text-right">Open</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>
                      <Link to="/documents/$docId" params={{ docId: d.id }} className="text-[13px] font-medium hover:underline">
                        {d.title}
                      </Link>
                      <p className="text-[11px] text-muted-foreground">
                        {d.id} · v{d.version} {d.canonical && "· canonical"}
                      </p>
                    </TableCell>
                    <TableCell className="text-[12.5px]">{d.docType}</TableCell>
                    <TableCell className="text-[12.5px]">
                      {d.client}
                      <span className="block text-[11px] text-muted-foreground">{d.project}</span>
                    </TableCell>
                    <TableCell className="text-[12.5px]">{userName(d.ownerId)}</TableCell>
                    <TableCell>
                      <StatusBadge status={d.status} />
                    </TableCell>
                    <TableCell className="text-[12.5px] tabular-nums">{fmtDate(d.effectiveDate)}</TableCell>
                    <TableCell className="text-right">
                      <Link to="/documents/$docId" params={{ docId: d.id }}>
                        <Button size="sm" variant="ghost">
                          Open
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}

function Filter({
  value,
  onChange,
  options,
  allLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  allLabel: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-48">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {o === "all" ? allLabel : o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
