import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, SectionCard, Field, EmptyState } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/harvai/ActionButton";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmtDate } from "@/lib/harvai/logic";
import type { DocRequest } from "@/lib/harvai/types";
import { FilePlus2 } from "lucide-react";

export const Route = createFileRoute("/requests/")({
  validateSearch: (search: Record<string, unknown>) => ({
    queue: typeof search.queue === "string" ? search.queue : "mine",
  }),
  head: () => ({
    meta: [
      { title: "Document Requests — HarvAI" },
      {
        name: "description",
        content:
          "Business document requests raised for Legal and HR, with review, return, rejection and routing decisions.",
      },
      { property: "og:title", content: "HarvAI Document Requests" },
      {
        property: "og:description",
        content: "Raise, review and route document requests into the governed lifecycle.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RequestsQueue,
});

const QUEUE_META: Record<string, { label: string; description: string }> = {
  mine: { label: "My Requests", description: "Requests you have raised, at every stage." },
  queue: {
    label: "Request Queue",
    description: "Submitted requests awaiting your review decision.",
  },
  returned: { label: "Returned Requests", description: "Requests returned for clarification." },
  completed: {
    label: "Completed Requests",
    description: "Requests routed to Legal or HR for drafting.",
  },
  routed: { label: "Routed Requests", description: "Requests routed into the document lifecycle." },
  all: { label: "All Requests", description: "Every request visible to your role." },
};

function RequestsQueue() {
  const { queue } = Route.useSearch();
  const { requests, currentUser, role, userName, updateRequest, notify } = useHarv();
  const navigate = useNavigate();
  const [open, setOpen] = useState<DocRequest | null>(null);
  const [comment, setComment] = useState("");

  const isReviewer = role === "General User Reviewer";
  const meta = QUEUE_META[queue] ?? QUEUE_META.mine;

  const rows = useMemo(() => {
    const base = isReviewer
      ? requests
      : requests.filter((r) => r.requesterId === currentUser.id || role !== "General User");
    switch (queue) {
      case "queue":
        return base.filter(
          (r) => r.status === "Request Submitted" || r.status === "Request Under Review",
        );
      case "returned":
        return base.filter((r) => r.status === "Request Returned");
      case "completed":
      case "routed":
        return base.filter((r) => r.status === "Request Routed");
      case "mine":
        return isReviewer ? base : base.filter((r) => r.requesterId === currentUser.id);
      default:
        return base;
    }
  }, [requests, queue, currentUser.id, isReviewer, role]);

  const act = (
    r: DocRequest,
    action: string,
    status: DocRequest["status"],
    tone: "success" | "warning" | "danger",
  ) => {
    updateRequest(
      r.id,
      { status, routedTo: status === "Request Routed" ? r.fn : r.routedTo },
      action,
      comment || undefined,
    );
    notify({
      title: action,
      body: `${r.title} (${r.id})`,
      roles: [r.fn === "Legal" ? "Legal Counsel" : "HR User", "General User"],
      link: "/requests",
      tone: tone === "danger" ? "danger" : tone === "warning" ? "warning" : "success",
    });
    toast.success(action, { description: r.id });
    setComment("");
    setOpen(null);
  };

  return (
    <div className="pb-12">
      <PageHeader
        title={meta.label}
        description={meta.description}
        meta={<Pill tone="navy">{rows.length} requests</Pill>}
        actions={
          <Link to="/requests/new">
            <Button size="sm">
              <FilePlus2 className="size-4" /> Raise request
            </Button>
          </Link>
        }
      />

      <div className="px-6 py-6">
        {rows.length === 0 ? (
          <EmptyState
            title="No requests here"
            description="Requests appear once raised by business users and progressed by the reviewer."
            action={
              <Link to="/requests/new">
                <Button size="sm" variant="outline">
                  Raise a request
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
            <Table>
              <TableHeader className="bg-surface">
                <TableRow>
                  <TableHead>Request</TableHead>
                  <TableHead>Function</TableHead>
                  <TableHead>Client / Project</TableHead>
                  <TableHead>Requester</TableHead>
                  <TableHead>Needed by</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <button
                        onClick={() => setOpen(r)}
                        className="text-left text-[13px] font-medium hover:underline"
                      >
                        {r.title}
                      </button>
                      <p className="text-[11px] text-muted-foreground">
                        {r.id} · {r.docType} · {r.urgency}
                      </p>
                    </TableCell>
                    <TableCell className="text-[12.5px]">{r.fn}</TableCell>
                    <TableCell className="text-[12.5px]">
                      {r.client}
                      <span className="block text-[11px] text-muted-foreground">{r.project}</span>
                    </TableCell>
                    <TableCell className="text-[12.5px]">{userName(r.requesterId)}</TableCell>
                    <TableCell className="text-[12.5px] tabular-nums">
                      {fmtDate(r.neededBy)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="ghost" onClick={() => setOpen(r)}>
                        {isReviewer ? "Review" : "Open"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <Sheet open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {open && (
            <>
              <SheetHeader>
                <SheetTitle>{open.title}</SheetTitle>
                <SheetDescription>
                  {open.id} · {open.fn} · {open.docType}
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-5 px-4 pb-8">
                <dl className="grid grid-cols-2 gap-3">
                  <Field label="Status" value={<StatusBadge status={open.status} />} />
                  <Field label="Urgency" value={open.urgency} />
                  <Field label="Client" value={open.client} />
                  <Field label="Project" value={`${open.project} · ${open.projectCode}`} />
                  <Field label="Counterparty" value={open.counterparty} />
                  <Field label="Needed by" value={fmtDate(open.neededBy)} />
                  <Field label="Requester" value={userName(open.requesterId)} />
                  <Field label="Reviewer" value={userName(open.reviewerId)} />
                </dl>
                <SectionCard title="Purpose">
                  <p className="text-[13px] text-foreground">{open.purpose}</p>
                  {open.comments && (
                    <p className="mt-2 text-[12.5px] text-muted-foreground">{open.comments}</p>
                  )}
                  {open.files.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {open.files.map((f) => (
                        <Pill key={f} tone="muted">
                          {f}
                        </Pill>
                      ))}
                    </div>
                  )}
                </SectionCard>
                <SectionCard title="History">
                  <ol className="space-y-2.5">
                    {open.history.map((h, i) => (
                      <li key={i} className="border-l-2 border-border pl-3">
                        <p className="text-[12.5px] font-medium text-foreground">{h.action}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {h.by} · {fmtDate(h.at)}
                        </p>
                        {h.comment && (
                          <p className="mt-0.5 text-[12px] text-muted-foreground">{h.comment}</p>
                        )}
                      </li>
                    ))}
                  </ol>
                </SectionCard>

                {isReviewer &&
                  open.status !== "Request Routed" &&
                  open.status !== "Request Rejected" && (
                    <SectionCard
                      title="Review decision"
                      description="Routing creates the drafting task for the owning function."
                    >
                      <Textarea
                        rows={3}
                        placeholder="Decision comment (required for return or rejection)"
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                      />
                      <div className="mt-3 flex flex-wrap gap-2">
                        <ActionButton
                          size="sm"
                          onAction={() =>
                            act(open, `Routed to ${open.fn}`, "Request Routed", "success")
                          }
                          pendingLabel="Routing..."
                        >
                          Route to {open.fn}
                        </ActionButton>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!comment}
                          onClick={() =>
                            act(open, "Returned for clarification", "Request Returned", "warning")
                          }
                        >
                          Return for clarification
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={!comment}
                          onClick={() =>
                            act(open, "Request rejected", "Request Rejected", "danger")
                          }
                        >
                          Reject
                        </Button>
                      </div>
                    </SectionCard>
                  )}

                {!isReviewer && open.status === "Request Returned" && (
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      updateRequest(
                        open.id,
                        { status: "Request Submitted" },
                        "Resubmitted after clarification",
                      );
                      toast.success("Request resubmitted");
                      setOpen(null);
                    }}
                  >
                    Resubmit request
                  </Button>
                )}

                {open.status === "Request Routed" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => navigate({ to: "/documents", search: { queue: "intake" } })}
                  >
                    View drafting intake queue
                  </Button>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
