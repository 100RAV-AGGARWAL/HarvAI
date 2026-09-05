import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useHarv, newVersion } from "@/lib/harvai/store";
import {
  PageHeader,
  SectionCard,
  Field,
  Stepper,
  EmptyState,
} from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/harvai/ActionButton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import {
  can,
  externalPartyLabel,
  fmtDate,
  fmtDateTime,
  fnForRole,
  isTPA,
  metadataCompletenessOf,
  missingApprovalFields,
  missingHandoffFields,
  publicationRouteOf,
  waitForProcessing,
} from "@/lib/harvai/logic";
import { DocExportActions } from "@/components/harvai/DocExportActions";
import { VersionTimeline } from "@/components/harvai/VersionTimeline";
import { AuditTimeline } from "@/components/harvai/AuditTimeline";
import { LinkageTree } from "@/components/harvai/LinkageTree";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Crown,
  FileSignature,
  Loader2,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

export const Route = createFileRoute("/documents/$docId")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.docId} — Document Detail · HarvAI` },
      {
        name: "description",
        content:
          "Full document record: metadata, versions, approvals, signatures, comments, audit history and AI insights.",
      },
      { property: "og:title", content: `HarvAI Document ${params.docId}` },
      {
        property: "og:description",
        content: "Governed document record with complete lifecycle evidence.",
      },
    ],
  }),
  component: DocumentDetail,
});

function DocumentDetail() {
  const { docId } = Route.useParams();
  const {
    documents,
    getDoc,
    updateDoc,
    transition,
    userName,
    audit,
    role,
    currentUser,
    notify,
    users,
    logAudit,
  } = useHarv();
  const navigate = useNavigate();
  const doc = getDoc(docId);
  const [metadata, setMetadata] = useState({
    title: doc?.title ?? "",
    client: doc?.client ?? "",
    project: doc?.project ?? "",
    projectCode: doc?.projectCode ?? "",
    counterparty: doc?.counterparty ?? "",
    reviewerId: doc?.reviewerId ?? "",
    zsSignatoryId: doc?.zsSignatoryId ?? "",
    clientSignatory: doc?.clientSignatory ?? "",
    jurisdiction: doc?.jurisdiction ?? "",
    effectiveDate: doc?.effectiveDate ?? "",
    expirationDate: doc?.expirationDate ?? "",
    dueDate: doc?.dueDate ?? "",
    commercialValue: doc?.commercialValue ?? "",
    purpose: doc?.purpose ?? "",
  });
  const party = externalPartyLabel(doc ?? { docType: "" });
  const tpa = isTPA(doc ?? { docType: "" });
  const allMetadata: [keyof typeof metadata, string][] = [
    ["title", "Document title"],
    ["client", party],
    ["project", "Project"],
    ["projectCode", "Project code"],
    ["counterparty", "Counterparty / employee"],
    ["reviewerId", "Assigned reviewer"],
    ["zsSignatoryId", "ZS signatory"],
    ["clientSignatory", `${party} signatory`],
    ["jurisdiction", "Jurisdiction"],
    ["effectiveDate", "Effective date"],
    ["expirationDate", "Expiration date"],
    ["purpose", "Business purpose"],
  ];
  const [metadataAttempted, setMetadataAttempted] = useState(false);
  const [savingMetadata, setSavingMetadata] = useState(false);
  const [acceptingHandoff, setAcceptingHandoff] = useState(false);
  const [reviewDecision, setReviewDecision] = useState<
    "return" | "reject" | "escalate" | "approve" | null
  >(null);
  const [reviewReason, setReviewReason] = useState("");

  useEffect(() => {
    if (!doc) return;
    setMetadata({
      title: doc.title,
      client: doc.client,
      project: doc.project,
      projectCode: doc.projectCode,
      counterparty: doc.counterparty,
      reviewerId: doc.reviewerId,
      zsSignatoryId: doc.zsSignatoryId,
      clientSignatory: doc.clientSignatory,
      jurisdiction: doc.jurisdiction,
      effectiveDate: doc.effectiveDate,
      expirationDate: doc.expirationDate,
      dueDate: doc.dueDate,
      commercialValue: doc.commercialValue,
      purpose: doc.purpose,
    });
  }, [doc?.updatedAt]);

  if (!doc)
    return (
      <div className="p-6">
        <EmptyState
          title="Document not found"
          description={`No record matches ${docId}.`}
          action={
            <Link to="/documents" search={{ queue: "all" }}>
              <Button>Back to queues</Button>
            </Link>
          }
        />
      </div>
    );

  const events = audit.filter((e) => e.docId === doc.id);
  const editable = can(role, "edit", doc);
  const requiredMetadata: [keyof typeof metadata, string][] = [
    "Draft",
    "Ready for Review",
    "Under Review",
  ].includes(doc.status)
    ? [["title", "Document title"]]
    : allMetadata;
  const signoffStarted = [
    "Submitted for Client Sign-off",
    "Awaiting Client-Signed Copy",
    "Client-Signed Copy Uploaded",
    "Client Sign-off Review",
    "Client Sign-off Verified",
  ].includes(doc.status);
  const ownsFunction = fnForRole(role) === doc.fn;
  const metadataEditable =
    !signoffStarted &&
    !doc.clientCopy &&
    (doc.ownerId === currentUser.id || ownsFunction || role === "Platform Administrator");
  const metadataDirty = Object.entries(metadata).some(
    ([key, value]) => value !== String(doc[key as keyof typeof doc] ?? ""),
  );
  const updateMetadata = (key: keyof typeof metadata, value: string) =>
    setMetadata((current) => ({ ...current, [key]: value }));
  const saveMetadata = async () => {
    setMetadataAttempted(true);
    setSavingMetadata(true);
    await waitForProcessing();
    updateDoc(doc.id, metadata);
    setSavingMetadata(false);
    toast.success("Document details updated", {
      description: missingHandoffFields({ ...doc, ...metadata }).length
        ? "You can complete the remaining mandatory fields before sign-off."
        : undefined,
    });
  };

  const saveDraft = () => {
    const version = String((parseFloat(doc.version) + 0.1).toFixed(1));
    updateDoc(doc.id, {
      version,
      versions: [...doc.versions, newVersion(version, "Working Draft", currentUser.name, "Draft")],
    });
    toast.success(`Draft saved as version ${version}`);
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

  const acceptHandoff = async () => {
    if (
      doc.status !== "Handed Off to Data Office" ||
      (role !== "Data Office User" && role !== "Data Office Reviewer")
    )
      return;
    setAcceptingHandoff(true);
    await waitForProcessing();
    transition(doc.id, "Metadata Completion in Progress", {
      action: "Handoff accepted by Data Office",
    });
    setAcceptingHandoff(false);
    toast.success("Handoff accepted", {
      description: "Document moved to Data Office metadata completion.",
    });
    navigate({ to: "/data-office/record/$docId", params: { docId: doc.id } });
  };

  const reviewerAllowed = can(role, "review", doc, currentUser.id);
  const linkApprover = can(role, "approveLink", doc, currentUser.id);
  const decideLink = (approved: boolean) => {
    if (!doc.linkage || !linkApprover) return;
    const source = getDoc(doc.linkage.sourceDocumentId);
    transition(doc.id, approved ? "Linked Record" : "Rejected", {
      action: approved ? "Record reuse link approved" : "Record reuse link rejected",
      comment: approved
        ? `${doc.projectCode} can reuse ${doc.linkage.sourceDocumentId}`
        : "Link request rejected by approver",
      patch: {
        published: approved,
        locked: true,
        linkage: {
          ...doc.linkage,
          approvalStatus: approved ? "Approved" : "Rejected",
          approvedAt: new Date().toISOString(),
          approvedBy: currentUser.name,
        },
      },
    });
    if (approved && source) {
      updateDoc(source.id, {
        linkedProjectCodes: Array.from(
          new Set([source.projectCode, ...(source.linkedProjectCodes ?? []), doc.projectCode]),
        ),
      });
      logAudit({
        docId: source.id,
        action: "Project code linked to executed agreement",
        comment: `${doc.projectCode} linked through ${doc.id}`,
      });
    }
    notify({
      title: approved ? "Record link approved" : "Record link rejected",
      body: `${doc.id} · ${doc.projectCode} ${approved ? "now reuses" : "cannot reuse"} ${doc.linkage.sourceDocumentId}.`,
      roles: [doc.fn === "Legal" ? "Legal Counsel" : "HR User"],
      link: `/documents/${doc.id}`,
      tone: approved ? "success" : "danger",
    });
    toast[approved ? "success" : "error"](approved ? "Record linked" : "Link request rejected");
  };
  const confirmReviewDecision = () => {
    if (!reviewDecision) return;
    if (reviewDecision === "approve" && missingApprovalFields(doc).length) {
      toast.error("Complete all document fields before ZS approval", {
        description: missingApprovalFields(doc).join(", "),
      });
      return;
    }
    if (reviewDecision !== "approve" && !reviewReason.trim()) {
      toast.error("A comment is mandatory for this decision");
      return;
    }
    const decision = {
      approve: { status: "Pending ZS Sign-off" as const, action: "Approve for ZS Sign-off" },
      return: { status: "Returned for Changes" as const, action: "Return for Changes" },
      reject: { status: "Rejected" as const, action: "Reject Document" },
      escalate: { status: "Escalated" as const, action: "Escalate" },
    }[reviewDecision];
    transition(doc.id, decision.status, {
      action: decision.action,
      comment: reviewReason || "Approved without additional comment.",
    });
    notify({
      title: decision.action,
      body: `${doc.id} — ${doc.title}`,
      roles:
        reviewDecision === "approve"
          ? ["Authorized ZS Signatory"]
          : [doc.fn === "Legal" ? "Legal Counsel" : "HR User"],
      link: reviewDecision === "approve" ? `/sign/${doc.id}` : `/editor/${doc.id}`,
      tone: reviewDecision === "approve" ? "warning" : "danger",
    });
    toast.success(decision.action, { description: doc.id });
    setReviewDecision(null);
    setReviewReason("");
  };

  const nextAction =
    doc.linkage?.approvalStatus === "Pending"
      ? null
      : can(role, "review", doc, currentUser.id)
        ? { label: "Open review workspace", to: "/review/$docId" as const }
        : can(role, "sign", doc, currentUser.id)
          ? { label: "Open signing", to: "/sign/$docId" as const }
          : (role === "Data Office User" || role === "Data Office Reviewer") &&
              doc.status === "Handed Off to Data Office"
            ? {
                label: acceptingHandoff ? "Accepting..." : "Accept handoff",
                to: "/documents/$docId" as const,
              }
            : can(role, "dataOffice", doc) || can(role, "dataOfficeApprove", doc)
              ? { label: "Open Data Office record", to: "/data-office/record/$docId" as const }
              : can(role, "verify", doc)
                ? { label: "Verify signed copy", to: "/verify/$docId" as const }
                : can(role, "publishDirect", doc)
                  ? { label: "Publish to repository", to: "/publish/$docId" as const }
                  : can(role, "handoff", doc)
                    ? { label: "Handoff to Data Office", to: "/handoff/$docId" as const }
                    : can(role, "submitClient", doc) || can(role, "uploadSigned", doc)
                      ? { label: `${party} sign-off`, to: "/client-signoff/$docId" as const }
                      : can(role, "edit", doc)
                        ? { label: "Open editor", to: "/editor/$docId" as const }
                        : null;

  return (
    <div className="pb-12">
      <PageHeader
        title={doc.title}
        description={`${doc.id} · ${doc.docType} · ${doc.fn} function · Version ${doc.version}`}
        meta={
          <>
            <StatusBadge status={doc.status} />
            {doc.canonical && (
              <Pill tone="success">
                <Crown className="size-3" /> Canonical
              </Pill>
            )}
            {doc.zsSignature && (
              <Pill tone="navy">
                <FileSignature className="size-3" /> ZS signed
              </Pill>
            )}
            {doc.clientCopy && <Pill tone="teal">{party}-signed copy on file</Pill>}
            {doc.locked && <Pill tone="warning">Content locked</Pill>}
            <Pill
              tone={doc.risk === "High" ? "danger" : doc.risk === "Medium" ? "warning" : "muted"}
            >
              Risk: {doc.risk}
            </Pill>
          </>
        }
        actions={
          <>
            <DocExportActions doc={doc} />
            {reviewerAllowed && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-escalate"
                  onClick={() => setReviewDecision("escalate")}
                >
                  <ArrowUpRight className="size-4" /> Escalate
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-danger"
                  onClick={() => setReviewDecision("reject")}
                >
                  <X className="size-4" /> Reject
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-returned"
                  onClick={() => setReviewDecision("return")}
                >
                  <AlertTriangle className="size-4" /> Return for changes
                </Button>
                <Button size="sm" onClick={() => setReviewDecision("approve")}>
                  <Check className="size-4" /> Approve for ZS Sign-off
                </Button>
              </>
            )}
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
                <ActionButton size="sm" onAction={submitReview} pendingLabel="Submitting...">
                  <Send className="size-4" /> Mark Ready for Review
                </ActionButton>
              </>
            )}
            {linkApprover && (
              <>
                <ActionButton
                  variant="outline"
                  size="sm"
                  onAction={() => decideLink(false)}
                  pendingLabel="Rejecting..."
                >
                  <X className="size-4" /> Reject link
                </ActionButton>
                <ActionButton size="sm" onAction={() => decideLink(true)} pendingLabel="Linking...">
                  <Check className="size-4" /> Approve link
                </ActionButton>
              </>
            )}
            {nextAction && (
              <Button
                size="sm"
                disabled={acceptingHandoff}
                onClick={() =>
                  nextAction.label.startsWith("Accept")
                    ? void acceptHandoff()
                    : navigate({ to: nextAction.to, params: { docId: doc.id } })
                }
              >
                {acceptingHandoff && <Loader2 className="size-4 animate-spin" />}
                {nextAction.label}
              </Button>
            )}
          </>
        }
      />

      <div className="border-b border-border bg-card px-6 py-4">
        <Stepper status={doc.status} route={publicationRouteOf(doc)} tpa={tpa} />
      </div>

      <div className="px-6 py-6">
        <Tabs defaultValue="overview">
          <TabsList className="flex w-full flex-wrap justify-start">
            {[
              "overview",
              "document",
              "metadata",
              "versions",
              "related",
              "approvals",
              "signatures",
              "comments",
              "audit",
              "ai",
            ].map((t) => (
              <TabsTrigger key={t} value={t} className="capitalize">
                {t === "ai" ? "AI Insights" : t === "related" ? "Related Records" : t}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="overview" className="mt-5 grid gap-6 lg:grid-cols-3">
            <SectionCard className="lg:col-span-2" title="Record overview">
              <dl className="grid gap-5 sm:grid-cols-3">
                <Field label="Current status" value={<StatusBadge status={doc.status} />} />
                <Field
                  label="Canonical"
                  value={doc.canonical ? "Yes — active canonical record" : "Not canonical"}
                />
                <Field label="Document owner" value={userName(doc.ownerId)} />
                <Field label="Reviewer" value={userName(doc.reviewerId)} />
                <Field label="ZS signatory" value={userName(doc.zsSignatoryId)} />
                <Field label={`${party} signatory`} value={doc.clientSignatory} />
                <Field label="Effective date" value={fmtDate(doc.effectiveDate)} />
                <Field label="Expiration date" value={fmtDate(doc.expirationDate)} />
                <Field label="Confidentiality" value={doc.confidentiality} />
                <Field
                  label="Retention"
                  value={doc.record?.retentionClass ?? "Contract — 7 years (proposed)"}
                />
                <Field label="Commercial value" value={doc.commercialValue} />
                <Field label="Jurisdiction" value={doc.jurisdiction} />
                <Field label="Dataset / data domain" value={doc.dataSet || "Not specified"} />
              </dl>
              <Separator className="my-5" />
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Next action
              </p>
              <p className="mt-1 text-sm">
                {nextAction
                  ? nextAction.label
                  : "No action available for your role at this lifecycle stage."}
              </p>
            </SectionCard>
            <SectionCard title="Related records">
              <LinkageTree document={doc} documents={documents} />
            </SectionCard>
          </TabsContent>

          <TabsContent value="document" className="mt-5">
            <SectionCard
              title="Document content"
              description={
                doc.locked
                  ? "Read-only — content locked after client sign-off submission."
                  : "Current working content."
              }
            >
              <article className="doc-page mx-auto max-w-3xl rounded-lg px-10 py-10 font-serif text-[13.5px] leading-7 text-foreground">
                <h2 className="mb-6 text-center font-sans text-base font-semibold uppercase tracking-wide">
                  {doc.title}
                </h2>
                {doc.sections.map((s) => (
                  <div key={s.id} className="mb-5">
                    <h3 className="mb-1 font-sans text-[13px] font-semibold">{s.heading}</h3>
                    <p>{s.body}</p>
                  </div>
                ))}
              </article>
            </SectionCard>
          </TabsContent>

          <TabsContent value="metadata" className="mt-5">
            <SectionCard
              title="Document metadata"
              description={
                metadataEditable
                  ? "These details can be completed or updated until external sign-off begins."
                  : "Metadata is read-only after external sign-off begins or for users outside the owning function."
              }
              actions={
                metadataEditable && metadataDirty ? (
                  <Button size="sm" disabled={savingMetadata} onClick={() => void saveMetadata()}>
                    {savingMetadata && <Loader2 className="size-4 animate-spin" />}{" "}
                    {savingMetadata ? "Updating..." : "Save details"}
                  </Button>
                ) : undefined
              }
            >
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {(
                  [
                    ...allMetadata,
                    ["dueDate", "Due date"],
                    ["commercialValue", "Commercial value"],
                  ] as [keyof typeof metadata, string][]
                ).map(([key, label]) => (
                  <div key={key}>
                    <Label className="text-[11.5px]">
                      {label}
                      {requiredMetadata.some(([requiredKey]) => requiredKey === key) && (
                        <span className="ml-0.5 text-danger">*</span>
                      )}
                    </Label>
                    {key === "reviewerId" || key === "zsSignatoryId" ? (
                      <Select
                        value={metadata[key]}
                        onValueChange={(value) => updateMetadata(key, value)}
                        disabled={!metadataEditable}
                      >
                        <SelectTrigger
                          className={`mt-1 text-[12px] ${metadataAttempted && requiredMetadata.some(([requiredKey]) => requiredKey === key) && !metadata[key].trim() ? "border-danger ring-1 ring-danger/30" : ""}`}
                        >
                          <SelectValue placeholder={`Select ${label.toLowerCase()}`} />
                        </SelectTrigger>
                        <SelectContent>
                          {users
                            .filter((user) =>
                              key === "zsSignatoryId"
                                ? user.role === "Authorized ZS Signatory"
                                : user.role ===
                                  (doc.fn === "Legal" ? "Legal Reviewer" : "HR Reviewer"),
                            )
                            .map((user) => (
                              <SelectItem key={user.id} value={user.id}>
                                {user.name} · {user.title}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        className={`mt-1 text-[12px] ${metadataAttempted && requiredMetadata.some(([requiredKey]) => requiredKey === key) && !metadata[key].trim() ? "border-danger ring-1 ring-danger/30" : ""}`}
                        value={metadata[key]}
                        onChange={(event) => updateMetadata(key, event.target.value)}
                        disabled={!metadataEditable}
                        aria-invalid={
                          metadataAttempted &&
                          requiredMetadata.some(([requiredKey]) => requiredKey === key) &&
                          !metadata[key].trim()
                        }
                      />
                    )}
                  </div>
                ))}
              </div>
              <dl className="mt-5 grid gap-5 sm:grid-cols-3">
                <Field label="Document ID" value={doc.id} />
                <Field label="Document type" value={doc.docType} />
                <Field label="Template" value={doc.templateId} />
                <Field label="Metadata completeness" value={`${metadataCompletenessOf(doc)}%`} />
                <Field label="Created" value={fmtDateTime(doc.createdAt)} />
                <Field label="Last updated" value={fmtDateTime(doc.updatedAt)} />
              </dl>
            </SectionCard>
          </TabsContent>

          <TabsContent value="versions" className="mt-5">
            <SectionCard title="Version lineage">
              <VersionTimeline doc={doc} />
            </SectionCard>
          </TabsContent>

          <TabsContent value="related" className="mt-5">
            <SectionCard
              title="Agreement reuse tree"
              description="The executed source agreement and every project-specific branch that reuses it."
            >
              <LinkageTree document={doc} documents={documents} />
            </SectionCard>
            {doc.linkage && (
              <SectionCard className="mt-5" title="Link governance">
                <dl className="grid gap-4 sm:grid-cols-3">
                  <Field label="Relationship ID" value={doc.linkage.id} />
                  <Field label="Source agreement" value={doc.linkage.sourceDocumentId} />
                  <Field label="Approval status" value={doc.linkage.approvalStatus} />
                  <Field label="Approval route" value={doc.linkage.approvalRoute} />
                  <Field label="Requested by" value={doc.linkage.requestedBy} />
                  <Field label="Approved by" value={doc.linkage.approvedBy || "Pending"} />
                </dl>
              </SectionCard>
            )}
          </TabsContent>

          <TabsContent value="approvals" className="mt-5">
            <SectionCard title="Approval evidence">
              {events.filter((e) => /Approv|Return|Reject|Escalat|review/i.test(e.action))
                .length === 0 && doc.versions.every((v) => !v.approval) ? (
                <p className="text-sm text-muted-foreground">No internal approval recorded yet.</p>
              ) : (
                <ul className="space-y-3">
                  {doc.versions
                    .filter((v) => v.approval)
                    .map((v) => (
                      <li
                        key={v.id}
                        className="flex items-start gap-3 rounded-lg border border-border p-3"
                      >
                        <ShieldCheck className="mt-0.5 size-4 text-success" />
                        <div>
                          <p className="text-[13px] font-medium">{v.approval}</p>
                          <p className="text-[11.5px] text-muted-foreground">
                            Version {v.number} · {fmtDate(v.createdAt)}
                          </p>
                        </div>
                      </li>
                    ))}
                  {events
                    .filter((e) => /Approv|Return|Reject|Escalat/i.test(e.action))
                    .map((e) => (
                      <li key={e.id} className="rounded-lg border border-border p-3">
                        <p className="text-[13px] font-medium">{e.action}</p>
                        <p className="text-[11.5px] text-muted-foreground">
                          {e.user} · {e.role} · {fmtDateTime(e.at)}
                        </p>
                        {e.comment && <p className="mt-1 text-[12.5px]">{e.comment}</p>}
                      </li>
                    ))}
                </ul>
              )}
            </SectionCard>
          </TabsContent>

          <TabsContent value="signatures" className="mt-5 grid gap-6 md:grid-cols-2">
            <SectionCard title="ZS signature">
              {doc.zsSignature ? (
                <dl className="grid gap-4 sm:grid-cols-2">
                  <Field label="Signatory" value={doc.zsSignature.name} />
                  <Field label="Title" value={doc.zsSignature.title} />
                  <Field label="Signed on" value={fmtDate(doc.zsSignature.date)} />
                  <Field label="Method" value={doc.zsSignature.method} />
                  <div className="sm:col-span-2">
                    <Field label="Comments" value={doc.zsSignature.comment ?? "—"} />
                  </div>
                </dl>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Not yet signed by an authorized ZS signatory.
                </p>
              )}
            </SectionCard>
            <SectionCard title="Client / external signature">
              {doc.clientCopy ? (
                <dl className="grid gap-4 sm:grid-cols-2">
                  <Field label="Signed file" value={doc.clientCopy.fileName} />
                  <Field label="Format" value={doc.clientCopy.format} />
                  <Field label="Received" value={fmtDate(doc.clientCopy.receivedOn)} />
                  <Field label="Uploaded by" value={doc.clientCopy.uploadedBy} />
                  <Field label="Verification" value={doc.verification?.outcome ?? "Pending"} />
                  <Field label="Verified by" value={doc.verification?.by ?? "—"} />
                </dl>
              ) : (
                <p className="text-sm text-muted-foreground">No client-signed copy uploaded.</p>
              )}
            </SectionCard>
          </TabsContent>

          <TabsContent value="comments" className="mt-5">
            <SectionCard title="Comments">
              {doc.comments.length === 0 ? (
                <p className="text-sm text-muted-foreground">No comments recorded.</p>
              ) : (
                <ul className="space-y-3">
                  {doc.comments.map((c) => (
                    <li key={c.id} className="rounded-lg border border-border p-3">
                      <div className="flex items-center gap-2">
                        <p className="text-[13px] font-medium">{c.author}</p>
                        <Pill tone="muted">{c.role}</Pill>
                        <Pill tone="teal">{c.kind}</Pill>
                        <span className="ml-auto text-[11px] text-muted-foreground">
                          {fmtDateTime(c.at)}
                        </span>
                      </div>
                      {c.anchor && (
                        <p className="mt-1 text-[11.5px] text-muted-foreground">On: {c.anchor}</p>
                      )}
                      <p className="mt-1.5 text-[13px]">{c.body}</p>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          </TabsContent>

          <TabsContent value="audit" className="mt-5">
            <SectionCard title="Audit history" description="Immutable event log for this document.">
              <AuditTimeline events={events} />
            </SectionCard>
          </TabsContent>

          <TabsContent value="ai" className="mt-5">
            <SectionCard
              title="AI insights"
              description="Every insight cites a source record. AI cannot approve, sign, verify or publish."
            >
              <ul className="space-y-3">
                {doc.suggestions.map((s) => (
                  <li key={s.id} className="rounded-lg border border-border p-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="size-4 text-teal" />
                      <p className="text-[13px] font-medium">{s.title}</p>
                      <Pill tone="muted" className="ml-auto">
                        Confidence {Math.round(s.confidence * 100)}%
                      </Pill>
                    </div>
                    <p className="mt-1.5 text-[13px] text-muted-foreground">{s.body}</p>
                    <p className="mt-1.5 text-[11.5px] text-muted-foreground">Source: {s.source}</p>
                  </li>
                ))}
              </ul>
            </SectionCard>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!reviewDecision} onOpenChange={(open) => !open && setReviewDecision(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reviewDecision === "approve"
                ? "Approve for ZS Sign-off"
                : reviewDecision === "return"
                  ? "Return for Changes"
                  : reviewDecision === "reject"
                    ? "Reject Document"
                    : "Escalate"}
            </DialogTitle>
            <DialogDescription>
              {reviewDecision === "approve"
                ? "All mandatory document fields must be complete before approval."
                : "Add a comment to record this review decision."}
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder={
              reviewDecision === "approve" ? "Comment (optional)" : "Comment (mandatory)"
            }
            value={reviewReason}
            onChange={(event) => setReviewReason(event.target.value)}
            className="min-h-28"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDecision(null)}>
              Cancel
            </Button>
            <ActionButton onAction={confirmReviewDecision} pendingLabel="Recording decision...">
              Confirm decision
            </ActionButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
