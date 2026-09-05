import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { toast } from "sonner";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, StatCard, SectionCard } from "@/components/harvai/Primitives";
import { Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { lifecycleIndex } from "@/lib/harvai/logic";
import { downloadBlob } from "@/lib/harvai/export";
import { FileDown } from "lucide-react";

export const Route = createFileRoute("/reports")({
  validateSearch: (search: Record<string, unknown>) => ({
    queue: typeof search.queue === "string" ? search.queue : "operational",
  }),
  head: () => ({
    meta: [
      { title: "Reports & Insights — HarvAI" },
      { name: "description", content: "Operational, approval and repository-quality metrics across the governed document lifecycle." },
      { property: "og:title", content: "HarvAI Reports and Insights" },
      { property: "og:description", content: "Cycle times, approval outcomes, metadata completeness and canonical coverage." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ReportsPage,
});

function ReportsPage() {
  const { queue } = Route.useSearch();
  const { documents, audit } = useHarv();

  const stats = useMemo(() => {
    const total = documents.length;
    const canonical = documents.filter((d) => d.canonical).length;
    const published = documents.filter((d) => lifecycleIndex(d.status) >= 8).length;
    const inFlight = documents.filter((d) => lifecycleIndex(d.status) < 8).length;
    const returned = audit.filter((e) => /Return/i.test(e.action)).length;
    const approvals = audit.filter((e) => /Approv/i.test(e.action)).length;
    const avgMeta = Math.round(documents.reduce((a, d) => a + d.metadataCompleteness, 0) / (total || 1));
    return { total, canonical, published, inFlight, returned, approvals, avgMeta };
  }, [documents, audit]);

  const byStage = useMemo(() => {
    const labels = ["Authoring", "Internal review", "ZS sign-off", "Client sign-off", "Verification", "Data Office", "Published"];
    const bucket = (i: number) => (i <= 0 ? 0 : i <= 1 ? 1 : i <= 3 ? 2 : i <= 5 ? 3 : i <= 6 ? 4 : i <= 7 ? 5 : 6);
    const counts = labels.map(() => 0);
    documents.forEach((d) => counts[bucket(lifecycleIndex(d.status))]++);
    return labels.map((label, i) => ({ label, count: counts[i] }));
  }, [documents]);

  const exportCsv = () => {
    const header = "Document ID,Title,Type,Client,Status,Version,Metadata %,Canonical\n";
    const body = documents
      .map((d) => [d.id, `"${d.title}"`, d.docType, `"${d.client}"`, d.status, d.version, d.metadataCompleteness, d.canonical].join(","))
      .join("\n");
    downloadBlob(new Blob([header + body], { type: "text/csv" }), "harvai_report.csv");
    toast.success("Report exported as CSV");
  };

  const title =
    queue === "quality" ? "Repository Quality" : queue === "approvals" ? "Approval Metrics" : "Operational Metrics";

  return (
    <div className="pb-12">
      <PageHeader
        title={title}
        description="Lifecycle throughput, approval outcomes and repository health across all functions."
        actions={<Button variant="outline" size="sm" onClick={exportCsv}><FileDown className="size-4" /> Export CSV</Button>}
      />

      <div className="grid gap-4 px-6 py-6 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total documents" value={stats.total} tone="info" />
        <StatCard label="In flight" value={stats.inFlight} tone="warning" />
        <StatCard label="Published records" value={stats.published} tone="success" />
        <StatCard label="Canonical records" value={stats.canonical} />
      </div>

      <div className="grid gap-6 px-6 lg:grid-cols-2">
        <SectionCard title="Lifecycle distribution" description="Where work currently sits across the ten-stage lifecycle.">
          <ul className="space-y-3">
            {byStage.map((s) => (
              <li key={s.label}>
                <div className="mb-1 flex justify-between text-[12.5px]">
                  <span>{s.label}</span>
                  <span className="tabular-nums text-muted-foreground">{s.count}</span>
                </div>
                <Progress value={(s.count / (stats.total || 1)) * 100} />
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard title="Approval and quality signals">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Approvals logged</dt>
              <dd className="text-2xl font-semibold tabular-nums">{stats.approvals}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Returns logged</dt>
              <dd className="text-2xl font-semibold tabular-nums">{stats.returned}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Avg metadata completeness</dt>
              <dd className="text-2xl font-semibold tabular-nums">{stats.avgMeta}%</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Canonical coverage</dt>
              <dd className="text-2xl font-semibold tabular-nums">
                {Math.round((stats.canonical / (stats.total || 1)) * 100)}%
              </dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <Pill tone="success">Audit trail complete</Pill>
            <Pill tone="muted">{audit.length} audit events</Pill>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
