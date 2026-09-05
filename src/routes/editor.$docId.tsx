import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useHarv, newVersion } from "@/lib/harvai/store";
import { DocExportActions } from "@/components/harvai/DocExportActions";
import { PageHeader, SectionCard, Field, EmptyState } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/harvai/ActionButton";
import { LinkageTree } from "@/components/harvai/LinkageTree";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { can, fmtDate } from "@/lib/harvai/logic";
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Table2,
  Heading1,
  Heading2,
  MessageSquarePlus,
  GitCompare,
  Save,
  Send,
  History,
  Sparkles,
  Check,
  X,
  Pencil,
  Lock,
  Search as SearchIcon,
  AlignLeft,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { TEMPLATES } from "@/lib/harvai/data";

export const Route = createFileRoute("/editor/$docId")({
  head: ({ params }) => ({
    meta: [
      { title: `Editor — ${params.docId} · HarvAI` },
      {
        name: "description",
        content:
          "In-application document editor with clause library, tracked changes, comments and governed AI drafting assistance.",
      },
      { property: "og:title", content: "HarvAI Document Editor" },
      {
        property: "og:description",
        content: "Draft, comment and track changes before submitting for internal review.",
      },
    ],
  }),
  component: Editor,
});

const CLAUSES = [
  {
    name: "Mutual Indemnity (Approved v3.1)",
    body: "Each party shall indemnify, defend and hold harmless the other party from third-party claims arising out of the indemnifying party's breach of its confidentiality obligations under this Agreement.",
  },
  {
    name: "Liability Cap — 150% of Fees",
    body: "Each party's aggregate liability arising out of or related to this Agreement shall not exceed one hundred and fifty percent (150%) of the fees paid or payable in the twelve (12) months preceding the event giving rise to the claim.",
  },
  {
    name: "Data Protection — Article 28",
    body: "The Processor shall process Personal Data only on documented instructions from the Controller, including with regard to transfers to a third country.",
  },
  {
    name: "Assignment Restriction",
    body: "Neither party may assign this Agreement without the prior written consent of the other party, such consent not to be unreasonably withheld.",
  },
  {
    name: "Notices",
    body: "All notices shall be in writing and delivered to the addresses set out in the signature block, or such other address as notified in writing.",
  },
];

function Toolbar() {
  const btn =
    "inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground";
  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-border bg-surface px-3 py-1.5">
      {[Heading1, Heading2, AlignLeft, Bold, Italic, Underline, List, ListOrdered, Table2].map(
        (Icon, i) => (
          <button key={i} className={btn} type="button" aria-label={`Format ${i}`}>
            <Icon className="size-4" />
          </button>
        ),
      )}
      <Separator orientation="vertical" className="mx-1 h-5" />
      <button className={btn} type="button" aria-label="Comment">
        <MessageSquarePlus className="size-4" />
      </button>
      <button className={btn} type="button" aria-label="Track changes">
        <GitCompare className="size-4" />
      </button>
      <button className={btn} type="button" aria-label="Search">
        <SearchIcon className="size-4" />
      </button>
    </div>
  );
}

function Editor() {
  const { docId } = Route.useParams();
  const {
    documents,
    getDoc,
    updateDoc,
    transition,
    addComment,
    role,
    currentUser,
    userName,
    notify,
    logAudit,
  } = useHarv();
  const navigate = useNavigate();
  const doc = getDoc(docId);
  const [comment, setComment] = useState("");
  const [anchor, setAnchor] = useState("");

  if (!doc)
    return (
      <div className="p-6">
        <EmptyState title="Document not found" />
      </div>
    );

  const template = TEMPLATES.find((t) => t.id === doc.templateId);
  const editable = can(role, "edit", doc);

  const updateSection = (id: string, body: string) => {
    updateDoc(doc.id, {
      sections: doc.sections.map((s) => (s.id === id ? { ...s, body, tracked: true } : s)),
    });
  };

  const saveDraft = () => {
    const v = String((parseFloat(doc.version) + 0.1).toFixed(1));
    updateDoc(doc.id, {
      version: v,
      versions: [...doc.versions, newVersion(v, "Working Draft", currentUser.name, "Draft")],
    });
    logAudit({ docId: doc.id, action: "Version created", next: `v${v}`, version: v });
    toast.success(`Draft saved as version ${v}`);
  };

  const submitReview = () => {
    transition(doc.id, "Ready for Review", {
      action: "Submitted for review",
      comment: "Submitted to assigned reviewer.",
    });
    notify({
      title: "New document submitted for review",
      body: `${doc.id} — ${doc.title} is in your review queue.`,
      roles: [doc.fn === "Legal" ? "Legal Reviewer" : "HR Reviewer"],
      link: `/review/${doc.id}`,
      tone: "info",
    });
    toast.success("Marked Ready for Review", {
      description: `Assigned to ${userName(doc.reviewerId)}`,
    });
    navigate({ to: "/documents", search: { queue: "in-review" } });
  };

  const applySuggestion = (id: string, accept: boolean) => {
    const s = doc.suggestions.find((x) => x.id === id)!;
    updateDoc(doc.id, {
      suggestions: doc.suggestions.map((x) =>
        x.id === id ? { ...x, state: accept ? "accepted" : "rejected" } : x,
      ),
      sections:
        accept && s.kind === "clause"
          ? [
              ...doc.sections,
              {
                id: `${doc.id}-ai-${id}`,
                heading: s.title.replace("Insert approved ", ""),
                body: s.body,
                tracked: true,
              },
            ]
          : doc.sections,
    });
    logAudit({
      docId: doc.id,
      action: accept ? "AI suggestion accepted" : "AI suggestion rejected",
      comment: s.title,
    });
    toast[accept ? "success" : "message"](
      accept ? "Suggestion applied as a tracked change" : "Suggestion rejected",
    );
  };

  const insertClause = (name: string, body: string) => {
    updateDoc(doc.id, {
      sections: [
        ...doc.sections,
        { id: `${doc.id}-cl-${Date.now()}`, heading: name, body, tracked: true },
      ],
    });
    logAudit({ docId: doc.id, action: "Document edited", comment: `Clause inserted: ${name}` });
    toast.success("Clause inserted from library");
  };

  return (
    <div className="pb-8">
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
        description={`${doc.id} · ${doc.docType} · v${doc.version} · Reviewer: ${userName(doc.reviewerId)}`}
        meta={
          <>
            <StatusBadge status={doc.status} />
            {!editable && (
              <Pill tone="warning">
                <Lock className="size-3" /> Read-only at this stage
              </Pill>
            )}
            <Pill tone="teal">Template: {template?.name}</Pill>
            {doc.linkage && <Pill tone="navy">Linked to {doc.linkage.sourceDocumentId}</Pill>}
          </>
        }
        actions={
          <>
            <DocExportActions doc={doc} />

            <Link to="/documents/$docId" params={{ docId: doc.id }}>
              <Button variant="outline" size="sm">
                <History className="size-4" /> History
              </Button>
            </Link>
            {editable && (
              <>
                <ActionButton
                  variant="outline"
                  size="sm"
                  onAction={saveDraft}
                  pendingLabel="Saving..."
                >
                  <Save className="size-4" /> Save as Draft
                </ActionButton>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button size="sm">
                      <Send className="size-4" /> Mark Ready for Review
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Submit for internal review</DialogTitle>
                      <DialogDescription>
                        The document will move to {userName(doc.reviewerId)}'s review queue. You
                        cannot approve your own submission. Editing remains available until the
                        reviewer starts their decision.
                      </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                      <ActionButton onAction={submitReview} pendingLabel="Submitting...">
                        Confirm submission
                      </ActionButton>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </>
            )}
          </>
        }
      />

      <div className="grid gap-0 lg:grid-cols-[240px_minmax(0,1fr)_340px]">
        {/* Left panel */}
        <aside className="border-r border-border bg-card px-4 py-4 lg:min-h-[calc(100vh-14rem)]">
          <Tabs defaultValue="outline">
            <TabsList className="w-full">
              <TabsTrigger value="outline" className="flex-1 text-[11px]">
                Outline
              </TabsTrigger>
              <TabsTrigger value="clauses" className="flex-1 text-[11px]">
                Clauses
              </TabsTrigger>
              <TabsTrigger value="sources" className="flex-1 text-[11px]">
                Sources
              </TabsTrigger>
            </TabsList>
            <TabsContent value="outline" className="mt-3 space-y-1">
              {doc.sections.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className="block truncate rounded-md px-2 py-1.5 text-[12.5px] text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {s.heading}
                </a>
              ))}
            </TabsContent>
            <TabsContent value="clauses" className="mt-3 space-y-2">
              {CLAUSES.map((c) => (
                <div key={c.name} className="rounded-lg border border-border p-2.5">
                  <p className="text-[12px] font-medium">{c.name}</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-1 h-6 px-1 text-[11px]"
                    disabled={!editable}
                    onClick={() => insertClause(c.name, c.body)}
                  >
                    Insert clause
                  </Button>
                </div>
              ))}
            </TabsContent>
            <TabsContent
              value="sources"
              className="mt-3 space-y-2 text-[12px] text-muted-foreground"
            >
              <p className="rounded-md border border-border p-2">
                Template: {template?.name} (v{template?.version})
              </p>
              <p className="rounded-md border border-border p-2">
                Playbook: {doc.client} — {doc.docType}
              </p>
              <p className="rounded-md border border-border p-2">Supporting: Workshop_agenda.pdf</p>
              <p className="rounded-md border border-border p-2">
                Related: {doc.projectCode} programme records
              </p>
              <LinkageTree document={doc} documents={documents} />
            </TabsContent>
          </Tabs>
        </aside>

        {/* Center editor */}
        <section className="min-w-0 bg-surface">
          <Toolbar />
          <div className="px-4 py-6 lg:px-10">
            <div className="doc-page mx-auto max-w-3xl rounded-sm px-12 py-14">
              <header className="mb-8 flex items-center justify-between border-b border-border pb-3 text-[10px] uppercase tracking-widest text-muted-foreground">
                <span>{doc.confidentiality}</span>
                <span>{doc.id}</span>
              </header>
              <h2 className="mb-8 text-center font-sans text-base font-semibold uppercase tracking-wide">
                {doc.title}
              </h2>
              {doc.sections.map((s) => (
                <div key={s.id} id={s.id} className="group mb-6">
                  <div className="flex items-center gap-2">
                    <h3 className="font-sans text-[13px] font-semibold">{s.heading}</h3>
                    {s.tracked && <Pill tone="warning">Tracked change</Pill>}
                    {editable && (
                      <Pencil className="size-3 text-muted-foreground opacity-0 transition group-hover:opacity-100" />
                    )}
                  </div>
                  {editable ? (
                    <Textarea
                      value={s.body}
                      onChange={(e) => updateSection(s.id, e.target.value)}
                      className="mt-1.5 min-h-24 resize-y border-transparent bg-transparent px-0 font-serif text-[13.5px] leading-7 shadow-none focus-visible:border-input focus-visible:bg-card"
                    />
                  ) : (
                    <p className="mt-1.5 font-serif text-[13.5px] leading-7">{s.body}</p>
                  )}
                  {doc.comments
                    .filter((c) => c.anchor === s.heading)
                    .map((c) => (
                      <div
                        key={c.id}
                        className="mt-2 rounded-md border-l-2 border-warning bg-warning-soft/50 px-3 py-2"
                      >
                        <p className="text-[11.5px] font-medium">
                          {c.author} · {c.role}
                        </p>
                        <p className="text-[12px]">{c.body}</p>
                      </div>
                    ))}
                </div>
              ))}
              <div className="mt-12 grid grid-cols-2 gap-8 border-t border-dashed border-border pt-8">
                {["ZS Associates, Inc.", doc.client].map((party, i) => (
                  <div key={party}>
                    <p className="font-sans text-[11px] uppercase tracking-wide text-muted-foreground">
                      For {party}
                    </p>
                    <div className="mt-8 h-10 border-b border-dashed border-muted-foreground/50" />
                    <p className="mt-1.5 text-[11.5px] text-muted-foreground">
                      {i === 0
                        ? `${userName(doc.zsSignatoryId)} — signature placeholder`
                        : `${doc.clientSignatory || "Client signatory"} — signature placeholder`}
                    </p>
                  </div>
                ))}
              </div>
              <footer className="mt-10 border-t border-border pt-3 text-center text-[10px] text-muted-foreground">
                Page 1 of 3 · {doc.id} · v{doc.version} · Generated by HarvAI
              </footer>
            </div>
          </div>
        </section>

        {/* Right panel */}
        <aside className="border-l border-border bg-card px-4 py-4">
          <Tabs defaultValue="ai">
            <TabsList className="w-full">
              <TabsTrigger value="ai" className="flex-1 text-[11px]">
                AI
              </TabsTrigger>
              <TabsTrigger value="comments" className="flex-1 text-[11px]">
                Comments
              </TabsTrigger>
              <TabsTrigger value="meta" className="flex-1 text-[11px]">
                Metadata
              </TabsTrigger>
            </TabsList>

            <TabsContent value="ai" className="mt-3 space-y-3">
              <p className="rounded-md bg-muted px-2.5 py-2 text-[11px] text-muted-foreground">
                AI drafts, compares and flags. It cannot approve, sign, submit to a client, verify
                signed copies or publish records.
              </p>
              {doc.suggestions.map((s) => (
                <div key={s.id} className="rounded-lg border border-border p-3">
                  <div className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 size-3.5 shrink-0 text-teal" />
                    <p className="text-[12.5px] font-medium">{s.title}</p>
                  </div>
                  <p className="mt-1.5 text-[12px] text-muted-foreground">{s.body}</p>
                  <div className="mt-2 space-y-0.5 text-[11px] text-muted-foreground">
                    <p>
                      <span className="font-medium text-foreground">Source:</span> {s.source}
                    </p>
                    <p>
                      <span className="font-medium text-foreground">Reason:</span> {s.reason}
                    </p>
                    <p>
                      <span className="font-medium text-foreground">Confidence:</span>{" "}
                      {Math.round(s.confidence * 100)}%
                    </p>
                  </div>
                  {s.state === "open" ? (
                    <div className="mt-2 flex gap-1.5">
                      <Button
                        size="sm"
                        className="h-7 text-[11px]"
                        disabled={!editable}
                        onClick={() => applySuggestion(s.id, true)}
                      >
                        <Check className="size-3" /> Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px]"
                        disabled={!editable}
                        onClick={() => applySuggestion(s.id, false)}
                      >
                        <X className="size-3" /> Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-[11px]"
                        disabled={!editable}
                        onClick={() => toast.message("Opened for editing before applying")}
                      >
                        <Pencil className="size-3" /> Edit
                      </Button>
                    </div>
                  ) : (
                    <Pill tone={s.state === "accepted" ? "success" : "muted"} className="mt-2">
                      {s.state}
                    </Pill>
                  )}
                </div>
              ))}
            </TabsContent>

            <TabsContent value="comments" className="mt-3 space-y-3">
              {doc.comments.length === 0 && (
                <p className="text-[12.5px] text-muted-foreground">No comments yet.</p>
              )}
              {doc.comments.map((c) => (
                <div key={c.id} className="rounded-lg border border-border p-3">
                  <p className="text-[12px] font-medium">
                    {c.author} <span className="font-normal text-muted-foreground">· {c.role}</span>
                  </p>
                  {c.anchor && <p className="text-[11px] text-muted-foreground">On: {c.anchor}</p>}
                  <p className="mt-1 text-[12.5px]">{c.body}</p>
                </div>
              ))}
              <Separator />
              <Input
                placeholder="Anchor to section (optional)"
                value={anchor}
                onChange={(e) => setAnchor(e.target.value)}
                className="h-8 text-[12px]"
              />
              <Textarea
                placeholder="Add a comment or response…"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="min-h-20 text-[12.5px]"
              />
              <Button
                size="sm"
                className="w-full"
                disabled={!comment.trim()}
                onClick={() => {
                  addComment(doc.id, {
                    body: comment,
                    kind: anchor ? "inline" : "general",
                    anchor: anchor || undefined,
                  });
                  setComment("");
                  setAnchor("");
                  toast.success("Comment added");
                }}
              >
                Add comment
              </Button>
            </TabsContent>

            <TabsContent value="meta" className="mt-3">
              <dl className="grid gap-3.5">
                <Field label="Client" value={doc.client} />
                <Field label="Project" value={`${doc.project} · ${doc.projectCode}`} />
                <Field label="Dataset" value={doc.dataSet || "Not specified"} />
                <Field label="Counterparty" value={doc.counterparty} />
                <Field label="Jurisdiction" value={doc.jurisdiction} />
                <Field label="Effective date" value={fmtDate(doc.effectiveDate)} />
                <Field label="Confidentiality" value={doc.confidentiality} />
                <Field label="ZS signatory" value={userName(doc.zsSignatoryId)} />
                <Field label="Client signatory" value={doc.clientSignatory} />
                <Field label="Version" value={`v${doc.version}`} />
              </dl>
              <Separator className="my-4" />
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Auto-filled placeholders
              </p>
              <ul className="mt-2 space-y-1 text-[11.5px] text-muted-foreground">
                {(template?.placeholders ?? []).map((p) => (
                  <li key={p} className="flex items-center justify-between gap-2">
                    <code className="text-[11px]">{p}</code>
                    <Check className="size-3 text-success" />
                  </li>
                ))}
              </ul>
            </TabsContent>
          </Tabs>
        </aside>
      </div>
    </div>
  );
}
