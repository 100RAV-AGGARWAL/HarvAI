import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, StatCard, EmptyState } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtDate, lifecycleIndex } from "@/lib/harvai/logic";
import { Crown, Search } from "lucide-react";

export const Route = createFileRoute("/repository")({
  head: () => ({
    meta: [
      { title: "Central Repository — HarvAI" },
      { name: "description", content: "Central record repository of published and canonical governed documents with lineage, retention and access metadata." },
      { property: "og:title", content: "HarvAI Central Repository" },
      { property: "og:description", content: "Browse published, canonical and superseded document records." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RepositoryPage,
});

function RepositoryPage() {
  const { documents, userName } = useHarv();
  const [q, setQ] = useState("");

  const records = useMemo(
    () => documents.filter((d) => lifecycleIndex(d.status) >= 7),
    [documents],
  );
  const rows = records.filter((d) =>
    [d.id, d.title, d.client, d.docType].join(" ").toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="pb-12">
      <PageHeader
        title="Central Repository"
        description="Single source of truth for governed document records owned by the Data Office."
      />
      <div className="grid gap-4 px-6 py-6 sm:grid-cols-4">
        <StatCard label="Repository records" value={records.length} tone="info" />
        <StatCard label="Canonical" value={records.filter((d) => d.canonical).length} tone="success" />
        <StatCard label="Published" value={records.filter((d) => d.status === "Published" || d.status === "Canonical").length} />
        <StatCard label="In governance" value={records.filter((d) => lifecycleIndex(d.status) < 8).length} tone="warning" />
      </div>

      <div className="px-6">
        <div className="relative mb-4 max-w-md">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search records, clients or types" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {rows.length === 0 ? (
          <EmptyState title="No repository records" description="Documents appear here once handed off to the Data Office." />
        ) : (
          <div className="rounded-xl border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Record</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Effective</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>
                      <p className="text-[13px] font-medium">{d.title}</p>
                      <p className="text-[11.5px] text-muted-foreground">{d.id} · v{d.version}</p>
                    </TableCell>
                    <TableCell className="text-[12.5px]">{d.client}</TableCell>
                    <TableCell className="text-[12.5px]">{d.docType}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge status={d.status} />
                        {d.canonical && <Pill tone="success"><Crown className="size-3" /> Canonical</Pill>}
                      </div>
                    </TableCell>
                    <TableCell className="text-[12.5px]">{userName(d.ownerId)}</TableCell>
                    <TableCell className="text-[12.5px]">{fmtDate(d.effectiveDate)}</TableCell>
                    <TableCell className="text-right">
                      <Link to="/documents/$docId" params={{ docId: d.id }}>
                        <Button variant="outline" size="sm">Open</Button>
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
