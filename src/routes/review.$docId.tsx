import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useHarv, newVersion } from "@/lib/harvai/store";
import { PageHeader, SectionCard, Field, EmptyState } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/harvai/ActionButton";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { can, fmtDate, fmtDateTime, missingApprovalFields } from "@/lib/harvai/logic";
import { TEMPLATES } from "@/lib/harvai/data";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  GitCompare,
  History,
  Save,
  Sparkles,
  X,
} from "lucide-react";
import { VersionTimeline } from "@/components/harvai/VersionTimeline";

export const Route = createFileRoute("/review/$docId")({
  head: ({ params }) => ({
    meta: [
      { title: `Review Workspace — ${params.docId} · HarvAI` },
      {
        name: "description",
        content:
          "Maker-reviewer workspace with tracked changes, template comparison, AI review summary and governed approval decisions.",
      },
      { property: "og:title", content: "HarvAI Review Workspace" },
      {
        property: "og:description",
        content:
          "Approve, return, reject or escalate internal document content with mandatory comments.",
      },
    ],
  }),
  component: ReviewWorkspace,
});

type Decision = "approve" | "return" | "reject" | "escalate";

function ReviewWorkspace() {
  const { docId } = Route.useParams();
  const { getDoc, transition, addComment, role, currentUser, userName, notify } = useHarv();
  const navigate = useNavigate();
  const doc = getDoc(docId);
  const [note, setNote] = useState("");
  const [anchor, setAnchor] = useState("");
  const [decision, setDecision] = useState<Decision | null>(null);
  const [reason, setReason] = useState("");

  if (!doc)
    return (
      <div className="p-6">
        <EmptyState title="Document not found" />
      </div>
    );
  const template = TEMPLATES.find((t) => t.id === doc.templateId);
  const allowed = can(role, "review", doc, currentUser.id);
  const isMaker = doc.ownerId === currentUser.id;
  const missingFields = missingApprovalFields(doc);

  const decisionMeta: Record<
    Decision,
    {
      title: string;
      status: Parameters<typeof transition>[1];
      commentRequired: boolean;
      description: string;
    }
  > = {
    approve: {
      title: "Approve for ZS Sign-off",
      status: "Approved for ZS Sign-off",
      commentRequired: false,
      description:
        "The document moves to Pending ZS Sign-off and becomes available to the authorized ZS signatory. Content can no longer be edited by the maker.",
    },
    return: {
      title: "Return for Changes",
      status: "Returned for Changes",
      commentRequired: true,
      description:
        "The document reopens in the maker queue with your comments visible. A comment is mandatory.",
    },
    reject: {
      title: "Reject Document",
      status: "Rejected",
      commentRequired: true,
      description:
        "The submission is rejected and cannot proceed without a new submission. A comment is mandatory.",
    },
    escalate: {
      title: "Escalate",
      status: "Escalated",
      commentRequired: true,
      description: "Escalates the document to the function lead. A comment is mandatory.",
    },
  };

  const confirmDecision = () => {
    if (!decision) return;
    const meta = decisionMeta[decision];
    if (meta.commentRequired && !reason.trim()) {
      toast.error("A comment is mandatory for this decision");
      return;
    }
    if (decision === "approve") {
      const missingFields = missingApprovalFields(doc);
      if (missingFields.length) {
        toast.error("Complete all document fields before ZS approval", {
          description: missingFields.join(", "),
        });
        return;
      }
    }
    addComment(doc.id, { body: reason || "Approved without additional comment.", kind: "review" });
    const version =
      decision === "approve"
        ? newVersion(
            doc.version,
            "Internally Approved",
            currentUser.name,
            "Approved for ZS Sign-off",
            { approval: `Approved by ${currentUser.name} (${role})` },
          )
        : undefined;
    transition(doc.id, decision === "approve" ? "Pending ZS Sign-off" : meta.status, {
      action: meta.title,
      comment: reason,
      version,
    });
    notify({
      title:
        decision === "approve" ? "ZS signature required" : `Document ${meta.title.toLowerCase()}`,
      body: `${doc.id} — ${doc.title}`,
      roles:
        decision === "approve"
          ? ["Authorized ZS Signatory"]
          : [doc.fn === "Legal" ? "Legal Counsel" : "HR User"],
      link: decision === "approve" ? `/sign/${doc.id}` : `/editor/${doc.id}`,
      tone: decision === "approve" ? "warning" : "danger",
    });
    toast.success(meta.title, { description: doc.id });
    setDecision(null);
    setReason("");
    navigate({
      to: "/documents",
      search: { queue: decision === "approve" ? "pending-zs" : "review-queue" },
    });
  };

  return (
    <div className="pb-12">
      <PageHeader
        title={
          <Link
            to="/documents/$docId"
            params={{ docId: doc.id }}
            className="transition-colors hover:text-primary"
          >
            {doc.title}
          </Link>
        }
        description={`${doc.id} · ${doc.docType} · ${doc.client} · ${doc.project}`}
        meta={
          <>
            <StatusBadge status={doc.status} />
            <Pill tone="muted">Maker: {userName(doc.ownerId)}</Pill>
            <Pill tone="muted">Reviewer: {userName(doc.reviewerId)}</Pill>
            <Pill tone="muted">Due {fmtDate(doc.dueDate)}</Pill>
            <Pill tone={doc.risk === "High" ? "danger" : "warning"}>Risk: {doc.risk}</Pill>
            <Pill tone="teal">v{doc.version}</Pill>
          </>
        }
        actions={
          allowed ? (
            <>
              <Link to="/documents/$docId" params={{ docId: doc.id }}>
                <Button variant="outline" size="sm">
                  <History className="size-4" /> History
                </Button>
              </Link>
              <ActionButton
                variant="outline"
                size="sm"
                onAction={() => toast.success("Review progress saved")}
                pendingLabel="Saving..."
              >
                <Save className="size-4" /> Save progress
              </ActionButton>
              <Button
                variant="outline"
                size="sm"
                className="text-escalate"
                onClick={() => setDecision("escalate")}
              >
                <ArrowUpRight className="size-4" /> Escalate
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-danger"
                onClick={() => setDecision("reject")}
              >
                <X className="size-4" /> Reject
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-returned"
                onClick={() => setDecision("return")}
              >
                <AlertTriangle className="size-4" /> Return for changes
              </Button>
              <Button size="sm" onClick={() => setDecision("approve")}>
                <Check className="size-4" /> Approve for ZS Sign-off
              </Button>
            </>
          ) : (
            <Link to="/documents/$docId" params={{ docId: doc.id }}>
              <Button variant="outline" size="sm">
                Open document record
              </Button>
            </Link>
          )
        }
      />

      {allowed && missingFields.length > 0 && (
        <div className="mx-6 mt-4 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-[12.5px] text-warning">
          <p className="font-medium">
            All fields must be completed before approving for ZS sign-off.
          </p>
          <p className="mt-1">Missing: {missingFields.join(" · ")}</p>
          <Link
            to="/documents/$docId"
            params={{ docId: doc.id }}
            className="mt-2 inline-block font-medium underline"
          >
            Open document metadata
          </Link>
        </div>
      )}

      {!allowed && (
        <div className="mx-6 mt-4 flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-[13px] text-warning">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            {isMaker
              ? "A maker cannot approve their own submission. You have read-only access to this review workspace."
              : "Review decisions are restricted to the assigned reviewer for this function and lifecycle stage."}
          </p>
        </div>
      )}

      <div className="grid gap-6 px-6 py-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <SectionCard
          title="Document preview"
          description="Tracked changes and inline comments are shown in context."
        >
          <article className="doc-page mx-auto max-w-3xl rounded-sm px-10 py-10">
            <h2 className="mb-8 text-center font-sans text-base font-semibold uppercase tracking-wide">
              {doc.title}
            </h2>
            {doc.sections.map((s) => (
              <div key={s.id} className="mb-6">
                <div className="flex items-center gap-2">
                  <h3 className="font-sans text-[13px] font-semibold">{s.heading}</h3>
                  {s.tracked && <Pill tone="warning">Tracked change</Pill>}
                </div>
                <p className="mt-1.5 font-serif text-[13.5px] leading-7">{s.body}</p>
                {doc.comments
                  .filter((c) => c.anchor === s.heading)
                  .map((c) => (
                    <div
                      key={c.id}
                      className="mt-2 rounded-md border-l-2 border-warning bg-warning-soft/50 px-3 py-2"
                    >
                      <p className="text-[11.5px] font-medium">
                        {c.author} · {c.role} · {fmtDateTime(c.at)}
                      </p>
                      <p className="text-[12px]">{c.body}</p>
                    </div>
                  ))}
              </div>
            ))}
          </article>
        </SectionCard>

        <div className="space-y-6">
          <SectionCard
            title="AI review summary"
            description="Cited analysis only — AI cannot approve."
          >
            <ul className="space-y-3">
              {doc.suggestions.slice(0, 3).map((s) => (
                <li key={s.id} className="rounded-lg border border-border p-3">
                  <p className="flex items-center gap-1.5 text-[12.5px] font-medium">
                    <Sparkles className="size-3.5 text-teal" />
                    {s.title}
                  </p>
                  <p className="mt-1 text-[12px] text-muted-foreground">{s.body}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Source: {s.source} · Confidence {Math.round(s.confidence * 100)}%
                  </p>
                </li>
              ))}
            </ul>
          </SectionCard>

          <SectionCard title="Reviewer workspace">
            <Tabs defaultValue="comments">
              <TabsList className="w-full">
                <TabsTrigger value="comments" className="flex-1 text-[11.5px]">
                  Comments
                </TabsTrigger>
                <TabsTrigger value="compare" className="flex-1 text-[11.5px]">
                  Template
                </TabsTrigger>
                <TabsTrigger value="meta" className="flex-1 text-[11.5px]">
                  Metadata
                </TabsTrigger>
                <TabsTrigger value="versions" className="flex-1 text-[11.5px]">
                  Versions
                </TabsTrigger>
              </TabsList>

              <TabsContent value="comments" className="mt-3 space-y-3">
                {doc.comments.map((c) => (
                  <div key={c.id} className="rounded-lg border border-border p-3">
                    <p className="text-[12px] font-medium">
                      {c.author}{" "}
                      <span className="font-normal text-muted-foreground">· {c.role}</span>
                    </p>
                    {c.anchor && (
                      <p className="text-[11px] text-muted-foreground">On: {c.anchor}</p>
                    )}
                    <p className="mt-1 text-[12.5px]">{c.body}</p>
                  </div>
                ))}
                <Input
                  placeholder="Anchor to section (optional)"
                  value={anchor}
                  onChange={(e) => setAnchor(e.target.value)}
                  className="h-8 text-[12px]"
                />
                <Textarea
                  placeholder="Add reviewer comment…"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="min-h-20 text-[12.5px]"
                />
                <Button
                  size="sm"
                  className="w-full"
                  disabled={!note.trim()}
                  onClick={() => {
                    addComment(doc.id, {
                      body: note,
                      kind: anchor ? "inline" : "general",
                      anchor: anchor || undefined,
                    });
                    setNote("");
                    setAnchor("");
                    toast.success("Comment added — visible to the maker");
                  }}
                >
                  Add comment
                </Button>
                <p className="text-[11px] text-muted-foreground">
                  Reviewers cannot silently edit maker content. All suggestions are recorded as
                  comments or tracked changes.
                </p>
              </TabsContent>

              <TabsContent value="compare" className="mt-3 space-y-2">
                <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
                  <GitCompare className="size-3.5" /> Compared against {template?.name} (v
                  {template?.version})
                </p>
                {doc.sections.map((s) => {
                  const original = template?.sections.find((t) => t.heading === s.heading);
                  const deviates = !original;
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-1.5"
                    >
                      <span className="truncate text-[12px]">{s.heading}</span>
                      <Pill tone={deviates ? "warning" : "success"}>
                        {deviates ? "Added / deviates" : "Matches template"}
                      </Pill>
                    </div>
                  );
                })}
              </TabsContent>

              <TabsContent value="meta" className="mt-3">
                <dl className="grid gap-3.5">
                  <Field label="Client" value={doc.client} />
                  <Field label="Project" value={`${doc.project} · ${doc.projectCode}`} />
                  <Field label="Counterparty" value={doc.counterparty} />
                  <Field label="Commercial value" value={doc.commercialValue} />
                  <Field label="Confidentiality" value={doc.confidentiality} />
                  <Field label="Effective date" value={fmtDate(doc.effectiveDate)} />
                  <Field label="ZS signatory" value={userName(doc.zsSignatoryId)} />
                </dl>
              </TabsContent>

              <TabsContent value="versions" className="mt-3">
                <VersionTimeline doc={doc} />
              </TabsContent>
            </Tabs>
          </SectionCard>
        </div>
      </div>

      <Dialog open={!!decision} onOpenChange={(o) => !o && setDecision(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{decision && decisionMeta[decision].title}</DialogTitle>
            <DialogDescription>{decision && decisionMeta[decision].description}</DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder={
              decision && decisionMeta[decision].commentRequired
                ? "Comment (mandatory)"
                : "Comment (optional)"
            }
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="min-h-28"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDecision(null)}>
              Cancel
            </Button>
            <ActionButton onAction={confirmDecision} pendingLabel="Recording decision...">
              Confirm decision
            </ActionButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
