import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, EmptyState, StatCard } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmtDate, metadataCompletenessOf, waitForProcessing } from "@/lib/harvai/logic";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/data-office/inbox")({
  validateSearch: (search: Record<string, unknown>) => ({
    queue: typeof search.queue === "string" ? search.queue : "new",
  }),
  head: () => ({
    meta: [
      { title: "Data Office Handoff Inbox — HarvAI" },
      {
        name: "description",
        content:
          "Data Office intake queue for handed-off signed documents, metadata completion and repository validation.",
      },
      { property: "og:title", content: "HarvAI Data Office Inbox" },
      {
        property: "og:description",
        content: "Accept handoffs, complete metadata and validate records for the repository.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DataOfficeInbox,
});

const HANDOFF_STATES = [
  "Handed Off to Data Office",
  "Metadata Completion in Progress",
  "Data Office Validation",
  "Duplicate Review",
  "Version Review",
  "Pending Data Office Approval",
  "Ready to Publish",
];

function DataOfficeInbox() {
  const { queue } = Route.useSearch();
  const { documents, transition, userName, role } = useHarv();
  const [processingId, setProcessingId] = useState<string | null>(null);

  const inbox = useMemo(
    () =>
      documents.filter(
        (d) =>
          HANDOFF_STATES.includes(d.status) ||
          (d.status === "Pending Link Approval" && d.linkage?.approvalRoute === "Data Office") ||
          (d.status === "Client Sign-off Verified" && !!d.handoff),
      ),
    [documents],
  );

  const rows = useMemo(() => {
    if (queue === "new")
      return inbox.filter((d) =>
        ["Handed Off to Data Office", "Pending Link Approval"].includes(d.status),
      );
    if (queue === "records") return inbox.filter((d) => d.status !== "Handed Off to Data Office");
    if (queue === "metadata") return inbox.filter((d) => metadataCompletenessOf(d) < 100);
    if (queue === "validation")
      return inbox.filter((d) =>
        [
          "Data Office Validation",
          "Pending Data Office Approval",
          "Ready to Publish",
          "Client Sign-off Verified",
        ].includes(d.status),
      );
    return inbox;
  }, [inbox, queue]);

  const label =
    queue === "metadata"
      ? "Metadata Completion"
      : queue === "validation"
        ? "Validation Queue"
        : queue === "records"
          ? "Data Office Records"
          : "Handoff Inbox";

  if (role !== "Data Office User" && role !== "Data Office Reviewer") {
    return (
      <div className="p-6">
        <EmptyState
          title="Data Office access required"
          description="Switch to a Data Office persona to open this inbox."
        />
      </div>
    );
  }

  const accept = async (id: string) => {
    setProcessingId(id);
    await waitForProcessing();
    transition(id, "Metadata Completion in Progress", {
      action: "Handoff accepted by Data Office",
    });
    toast.success("Handoff accepted", { description: `${id} moved to metadata completion.` });
    setProcessingId(null);
  };

  return (
    <div className="pb-12">
      <PageHeader
        title={label}
        description="Signed originals transferred from Legal and HR. The Data Office owns the record from this point forward."
        meta={<Pill tone="navy">{rows.length} items</Pill>}
      />

      <div className="space-y-6 px-6 py-6">
        <div className="grid-stat">
          <StatCard
            label="New handoffs"
            value={
              inbox.filter((d) =>
                ["Handed Off to Data Office", "Pending Link Approval"].includes(d.status),
              ).length
            }
            tone="info"
          />
          <StatCard
            label="Metadata incomplete"
            value={inbox.filter((d) => metadataCompletenessOf(d) < 100).length}
            tone="warning"
          />
          <StatCard
            label="In validation"
            value={inbox.filter((d) => d.status === "Data Office Validation").length}
          />
          <StatCard
            label="Ready to publish"
            value={inbox.filter((d) => d.status === "Ready to Publish").length}
            tone="success"
          />
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="Inbox clear"
            description="New items appear here when a verified document is handed off."
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
            <Table>
              <TableHeader className="bg-surface">
                <TableRow>
                  <TableHead>Document</TableHead>
                  <TableHead>Handoff</TableHead>
                  <TableHead>Client / Project</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Metadata</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((d) => (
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
                        {d.id} · v{d.version} · owner {userName(d.ownerId)}
                      </p>
                    </TableCell>
                    <TableCell className="text-[12.5px]">
                      {d.handoff?.id ?? "—"}
                      <span className="block text-[11px] text-muted-foreground">
                        {fmtDate(d.handoff?.at)}
                      </span>
                    </TableCell>
                    <TableCell className="text-[12.5px]">
                      {d.client}
                      <span className="block text-[11px] text-muted-foreground">{d.project}</span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={d.status} />
                    </TableCell>
                    <TableCell className="w-36">
                      <Progress value={metadataCompletenessOf(d)} className="h-1.5" />
                      <span className="mt-1 block text-[11px] tabular-nums text-muted-foreground">
                        {metadataCompletenessOf(d)}%
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      {d.status === "Pending Link Approval" ? (
                        <Link to="/documents/$docId" params={{ docId: d.id }}>
                          <Button size="sm">Review link</Button>
                        </Link>
                      ) : d.status === "Handed Off to Data Office" ? (
                        <Button
                          size="sm"
                          disabled={processingId === d.id}
                          onClick={() => void accept(d.id)}
                        >
                          {processingId === d.id && <Loader2 className="size-4 animate-spin" />}
                          {processingId === d.id ? "Accepting..." : "Accept"}
                        </Button>
                      ) : (
                        <Link to="/data-office/record/$docId" params={{ docId: d.id }}>
                          <Button size="sm" variant="outline">
                            Open record
                          </Button>
                        </Link>
                      )}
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
