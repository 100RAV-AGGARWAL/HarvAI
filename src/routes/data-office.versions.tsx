import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, SectionCard, EmptyState } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { VersionTimeline } from "@/components/harvai/VersionTimeline";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/harvai/ActionButton";
import { Textarea } from "@/components/ui/textarea";
import { lifecycleIndex } from "@/lib/harvai/logic";
import { Crown, GitBranch } from "lucide-react";

export const Route = createFileRoute("/data-office/versions")({
  head: () => ({
    meta: [
      { title: "Version Management — HarvAI Data Office" },
      {
        name: "description",
        content:
          "Manage version lineage, supersede prior versions and confirm the canonical record for each governed document family.",
      },
      { property: "og:title", content: "HarvAI Version Management" },
      {
        property: "og:description",
        content: "Version lineage and supersession control for repository records.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VersionsPage,
});

function VersionsPage() {
  const { documents, logAudit } = useHarv();
  const records = useMemo(
    () => documents.filter((d) => lifecycleIndex(d.status) >= 7),
    [documents],
  );
  const [selected, setSelected] = useState(records[0]?.id ?? "");
  const [note, setNote] = useState("");
  const doc = records.find((d) => d.id === selected) ?? records[0];

  if (!doc)
    return (
      <div className="p-6">
        <EmptyState
          title="No repository records"
          description="Records appear here after Data Office handoff."
          action={
            <Link to="/data-office/inbox" search={{ queue: "all" }}>
              <Button variant="outline">Open handoff inbox</Button>
            </Link>
          }
        />
      </div>
    );

  const act = (action: string) => {
    if (!note.trim()) {
      toast.error("A version decision comment is mandatory");
      return;
    }
    logAudit({ docId: doc.id, action, comment: note });
    toast.success(action);
    setNote("");
  };

  return (
    <div className="pb-12">
      <PageHeader
        title="Version Management"
        description="Confirm lineage, supersession and the canonical version of each record family."
      />
      <div className="grid gap-6 px-6 py-6 xl:grid-cols-[300px_minmax(0,1fr)]">
        <SectionCard title="Record families">
          <ul className="space-y-1.5">
            {records.map((d) => (
              <li key={d.id}>
                <button
                  onClick={() => setSelected(d.id)}
                  className={`w-full rounded-lg border p-2.5 text-left text-[12.5px] transition ${
                    d.id === doc.id ? "border-primary bg-accent" : "border-border hover:bg-muted"
                  }`}
                >
                  <span className="font-medium">{d.title}</span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    {d.id} · v{d.version} · {d.versions.length} versions
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </SectionCard>

        <div className="space-y-6">
          <SectionCard title={doc.title} description={`${doc.id} · current v${doc.version}`}>
            <div className="mb-4 flex flex-wrap gap-1.5">
              <StatusBadge status={doc.status} />
              {doc.canonical && (
                <Pill tone="success">
                  <Crown className="size-3" /> Canonical
                </Pill>
              )}
              <Pill tone="muted">
                <GitBranch className="size-3" /> {doc.versions.length} versions
              </Pill>
            </div>
            <VersionTimeline doc={doc} />
          </SectionCard>

          <SectionCard
            title="Version decision"
            description="Every lineage change is captured in the audit trail."
          >
            <Textarea
              className="min-h-24"
              placeholder="Reason for supersession or canonical change"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <ActionButton
                size="sm"
                onAction={() => act("Marked prior versions superseded")}
                pendingLabel="Updating..."
              >
                Mark prior versions superseded
              </ActionButton>
              <ActionButton
                variant="outline"
                size="sm"
                onAction={() => act("Confirmed canonical version")}
                pendingLabel="Confirming..."
              >
                Confirm canonical version
              </ActionButton>
              <Link to="/documents/$docId" params={{ docId: doc.id }}>
                <Button variant="outline" size="sm">
                  Open full record
                </Button>
              </Link>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
