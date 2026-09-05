import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, SectionCard, EmptyState } from "@/components/harvai/Primitives";
import { AuditTimeline } from "@/components/harvai/AuditTimeline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { downloadBlob } from "@/lib/harvai/export";
import { FileDown, Search } from "lucide-react";

export const Route = createFileRoute("/audit")({
  head: () => ({
    meta: [
      { title: "Audit History — HarvAI" },
      { name: "description", content: "Immutable audit trail of every document action, approval, signature and repository change with user, role and session evidence." },
      { property: "og:title", content: "HarvAI Audit History" },
      { property: "og:description", content: "Full chronological audit evidence for governance and compliance review." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuditPage,
});

function AuditPage() {
  const { audit } = useHarv();
  const [q, setQ] = useState("");

  const events = useMemo(
    () =>
      audit.filter((e) =>
        [e.action, e.user, e.role, e.docId, e.requestId, e.comment].join(" ").toLowerCase().includes(q.toLowerCase()),
      ),
    [audit, q],
  );

  const exportLog = () => {
    const header = "Timestamp,User,Role,Document,Action,Previous,Next,Comment,Session\n";
    const body = events
      .map((e) =>
        [e.at, e.user, e.role, e.docId ?? e.requestId ?? "", `"${e.action}"`, e.previous ?? "", e.next ?? "", `"${(e.comment ?? "").replace(/"/g, "'")}"`, e.session].join(","),
      )
      .join("\n");
    downloadBlob(new Blob([header + body], { type: "text/csv" }), "harvai_audit_log.csv");
    toast.success("Audit log exported");
  };

  return (
    <div className="pb-12">
      <PageHeader
        title="Audit History"
        description="Chronological, non-editable record of every governed action taken in HarvAI."
        actions={<Button variant="outline" size="sm" onClick={exportLog}><FileDown className="size-4" /> Export audit log</Button>}
      />
      <div className="px-6 py-6">
        <div className="relative mb-4 max-w-md">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Filter by action, user, role or document" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <SectionCard title={`${events.length} audit events`}>
          {events.length === 0 ? (
            <EmptyState title="No matching audit events" description="Adjust your filter to see recorded activity." action={<Link to="/"><Button variant="outline">Back to dashboard</Button></Link>} />
          ) : (
            <AuditTimeline events={events} />
          )}
        </SectionCard>
      </div>
    </div>
  );
}
