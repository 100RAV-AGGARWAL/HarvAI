import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, SectionCard, Field, EmptyState } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { can, fmtDate, isTPA, waitForProcessing } from "@/lib/harvai/logic";
import type { RecordForm } from "@/lib/harvai/types";
import { Loader2, Save, Send } from "lucide-react";

export const Route = createFileRoute("/data-office/record/$docId")({
  head: ({ params }) => ({
    meta: [
      { title: `Repository Record — ${params.docId} · HarvAI` },
      {
        name: "description",
        content:
          "Complete repository metadata, retention, access control, lineage and canonical eligibility for a handed-off document.",
      },
      { property: "og:title", content: "HarvAI Repository Record" },
      {
        property: "og:description",
        content: "Data Office metadata completion and validation for a signed document.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RecordScreen,
});

const GROUPS: {
  tab: string;
  label: string;
  fields: { key: keyof RecordForm; label: string; long?: boolean }[];
}[] = [
  {
    tab: "identity",
    label: "Identity",
    fields: [
      { key: "recordTitle", label: "Record title" },
      { key: "repositoryDocType", label: "Repository document type" },
      { key: "recordCategory", label: "Record category" },
      { key: "recordStatus", label: "Record status" },
      { key: "finalStatus", label: "Final status" },
      { key: "signedStatus", label: "Signed status" },
      { key: "partner", label: "Partner" },
      { key: "vendor", label: "Vendor" },
      { key: "projectAliases", label: "Project aliases" },
      { key: "dataOfficeOwner", label: "Data Office owner" },
    ],
  },
  {
    tab: "access",
    label: "Access & retention",
    fields: [
      { key: "confidentiality", label: "Confidentiality" },
      { key: "accessGroup", label: "Access group" },
      { key: "restrictedUsers", label: "Restricted users" },
      { key: "retentionClass", label: "Retention class" },
      { key: "retentionPeriod", label: "Retention period" },
      { key: "legalHold", label: "Legal hold" },
      { key: "archiveDate", label: "Archive date" },
    ],
  },
  {
    tab: "dates",
    label: "Key dates",
    fields: [
      { key: "executionDate", label: "Execution date" },
      { key: "renewalDate", label: "Renewal date" },
      { key: "terminationDate", label: "Termination date" },
      { key: "publicationDate", label: "Publication date" },
    ],
  },
  {
    tab: "lineage",
    label: "Lineage",
    fields: [
      { key: "versionNumber", label: "Version number" },
      { key: "previousVersion", label: "Previous version" },
      { key: "signedVersion", label: "Signed version" },
      { key: "supersededRecord", label: "Superseded record" },
      { key: "parentAgreement", label: "Parent agreement" },
      { key: "relatedDocuments", label: "Related documents" },
      { key: "canonicalEligibility", label: "Canonical eligibility" },
      { key: "notes", label: "Data Office notes", long: true },
    ],
  },
];

const ALL_KEYS = GROUPS.flatMap((g) => g.fields.map((f) => f.key));

function RecordScreen() {
  const { docId } = Route.useParams();
  const { getDoc, updateDoc, transition, addComment, role, logAudit, notify } = useHarv();
  const navigate = useNavigate();
  const doc = getDoc(docId);
  const [form, setForm] = useState<RecordForm>(() => ({
    recordTitle: doc?.title,
    repositoryDocType: doc?.docType,
    signedStatus: doc?.clientSignature ? "Fully Signed" : "Partially Signed",
    confidentiality: doc?.confidentiality,
    versionNumber: doc?.version,
    executionDate: doc?.clientSignature?.date?.slice(0, 10),
    ...(doc?.record ?? {}),
  }));
  const [returnComment, setReturnComment] = useState("");
  const [processing, setProcessing] = useState(false);

  if (!doc)
    return (
      <div className="p-6">
        <EmptyState
          title="Record not found"
          description="This document has not been handed off to the Data Office."
        />
      </div>
    );

  if (role !== "Data Office User" && role !== "Data Office Reviewer")
    return (
      <div className="p-6">
        <EmptyState
          title="Data Office access required"
          description="Switch to a Data Office persona to manage this record."
        />
      </div>
    );

  const set = (k: keyof RecordForm, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const filled = ALL_KEYS.filter((k) => (form[k] ?? "").toString().trim() !== "").length;
  const completeness = Math.round((filled / ALL_KEYS.length) * 100);
  const canApprove = role === "Data Office Reviewer";
  const canReturn = can(role, "returnDataOffice");
  const tpa = isTPA(doc);

  const acceptHandoff = async () => {
    if (doc.status !== "Handed Off to Data Office") return;
    setProcessing(true);
    await waitForProcessing();
    transition(doc.id, "Metadata Completion in Progress", {
      action: "Handoff accepted by Data Office",
    });
    toast.success("Handoff accepted", { description: "Repository metadata can now be completed." });
    setProcessing(false);
  };

  const save = async () => {
    setProcessing(true);
    await waitForProcessing();
    updateDoc(doc.id, { record: form, metadataCompleteness: completeness });
    logAudit({
      docId: doc.id,
      action: "Repository metadata updated",
      comment: `${completeness}% complete`,
    });
    toast.success("Metadata saved", { description: `${completeness}% complete` });
    setProcessing(false);
  };

  // Keeps already-recorded demo data on the corrected path without requiring a state reset.
  const continueToCanonical = async () => {
    setProcessing(true);
    await waitForProcessing();
    transition(doc.id, "Pending Data Office Approval", {
      action: "Verified signed copy queued for canonical review",
    });
    setProcessing(false);
    navigate({ to: "/data-office/canonical" });
  };

  const submitForApproval = async () => {
    if (!can(role, "dataOffice", doc)) {
      toast.error("Only Data Office users can submit metadata for approval");
      return;
    }
    setProcessing(true);
    await waitForProcessing();
    updateDoc(doc.id, { record: form, metadataCompleteness: completeness });
    transition(doc.id, "Pending Data Office Approval", {
      action: "Submitted for Data Office approval",
    });
    notify({
      title: "Record awaiting approval",
      body: `${doc.title} (${doc.id}) is ready for Data Office review.`,
      roles: ["Data Office Reviewer"],
      link: `/data-office/canonical`,
      tone: "info",
    });
    toast.success("Submitted for approval");
    setProcessing(false);
    navigate({ to: "/data-office/inbox", search: { queue: "validation" } });
  };

  const publish = async () => {
    if (!can(role, "dataOfficeApprove", doc)) {
      toast.error("Only a Data Office reviewer can approve this record");
      return;
    }
    setProcessing(true);
    await waitForProcessing();
    if (tpa && !doc.clientCopy) {
      transition(doc.id, "Ready for Client Sign-off", {
        action: "Data Office handover approved",
        comment: "Data Office steps completed before vendor sign-off.",
        patch: { record: form, metadataCompleteness: completeness, locked: false },
      });
      toast.success("Data Office handover approved", { description: "Ready for vendor sign-off." });
      setProcessing(false);
      navigate({ to: "/client-signoff/$docId", params: { docId: doc.id } });
      return;
    }
    transition(doc.id, "Published", {
      action: "Record published to repository",
      patch: { published: true, record: form, metadataCompleteness: completeness },
    });
    toast.success("Record published");
    setProcessing(false);
    navigate({ to: "/repository" });
  };

  const returnToOwner = () => {
    if (!returnComment.trim()) {
      toast.error("Add a comment before returning this document");
      return;
    }
    addComment(doc.id, { body: returnComment.trim(), kind: "review" });
    transition(doc.id, "Handoff Returned", {
      action: "Returned to owning function for changes",
      comment: returnComment.trim(),
      patch: { locked: false },
    });
    notify({
      title: "Data Office comments require changes",
      body: `${doc.title} (${doc.id}) was returned to the owning function.`,
      roles: [doc.fn === "Legal" ? "Legal Counsel" : "HR User"],
      link: `/editor/${doc.id}`,
      tone: "warning",
    });
    toast.success("Returned to owning function");
    setReturnComment("");
    navigate({ to: "/documents/$docId", params: { docId: doc.id } });
  };

  return (
    <div className="pb-12">
      <PageHeader
        title={doc.title}
        description="Repository record management — metadata, access, retention, lineage and canonical eligibility."
        meta={
          <>
            <StatusBadge status={doc.status} />
            <Pill tone="navy">{doc.id}</Pill>
            <Pill tone="muted">Handoff {doc.handoff?.id ?? "—"}</Pill>
            <Pill tone={completeness === 100 ? "success" : "warning"}>
              {completeness}% metadata
            </Pill>
          </>
        }
        actions={
          <div className="flex items-center gap-2">
            <Link to="/documents/$docId" params={{ docId: doc.id }}>
              <Button size="sm" variant="outline">
                Lifecycle record
              </Button>
            </Link>
            <Button size="sm" variant="outline" disabled={processing} onClick={() => void save()}>
              {processing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}{" "}
              {processing ? "Processing..." : "Save"}
            </Button>
            {doc.status === "Handed Off to Data Office" && (
              <Button size="sm" disabled={processing} onClick={() => void acceptHandoff()}>
                {processing && <Loader2 className="size-4 animate-spin" />}{" "}
                {processing ? "Accepting..." : "Accept handoff"}
              </Button>
            )}
            {can(role, "dataOffice", doc) &&
              doc.status !== "Handed Off to Data Office" &&
              doc.status !== "Pending Data Office Approval" &&
              !(tpa && doc.status === "Client Sign-off Verified") &&
              !doc.published && (
                <Button size="sm" disabled={processing} onClick={() => void submitForApproval()}>
                  {processing ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Send className="size-4" />
                  )}{" "}
                  {processing ? "Submitting..." : "Submit for approval"}
                </Button>
              )}
            {doc.status === "Pending Data Office Approval" && tpa && !!doc.clientCopy && (
              <Link to="/data-office/canonical">
                <Button size="sm">Open canonical review</Button>
              </Link>
            )}
            {tpa && doc.status === "Client Sign-off Verified" && (
              <Button size="sm" disabled={processing} onClick={() => void continueToCanonical()}>
                {processing && <Loader2 className="size-4 animate-spin" />}{" "}
                {processing ? "Opening..." : "Continue to canonical review"}
              </Button>
            )}
            {canApprove &&
              doc.status === "Pending Data Office Approval" &&
              !(tpa && !!doc.clientCopy) && (
                <Button size="sm" disabled={processing} onClick={() => void publish()}>
                  {processing && <Loader2 className="size-4 animate-spin" />}{" "}
                  {processing ? "Processing..." : tpa ? "Approve handover" : "Approve and publish"}
                </Button>
              )}
          </div>
        }
      />

      <div className="space-y-6 px-6 py-6">
        {canReturn && (
          <SectionCard
            title="Data Office review comments"
            description="Add feedback and return the document to its owning function for changes."
          >
            <Textarea
              rows={3}
              value={returnComment}
              onChange={(event) => setReturnComment(event.target.value)}
              placeholder="Describe the changes required before this record can proceed."
            />
            <Button className="mt-3" variant="outline" onClick={returnToOwner}>
              Return to owning function
            </Button>
          </SectionCard>
        )}

        <SectionCard
          title="Source document"
          description="Read-only lifecycle facts carried over with the handoff."
        >
          <dl className="grid gap-4 md:grid-cols-4">
            <Field label="Client" value={doc.client} />
            <Field label="Project" value={`${doc.project} · ${doc.projectCode}`} />
            <Field label="Counterparty" value={doc.counterparty} />
            <Field label="Jurisdiction" value={doc.jurisdiction} />
            <Field label="Effective" value={fmtDate(doc.effectiveDate)} />
            <Field label="Expiration" value={fmtDate(doc.expirationDate)} />
            <Field label="ZS signature" value={doc.zsSignature?.name ?? "—"} />
            <Field label="Client signature" value={doc.clientSignature?.name ?? "—"} />
          </dl>
          <div className="mt-4">
            <Progress value={completeness} className="h-2" />
            <p className="mt-1 text-[11px] text-muted-foreground">
              {filled} of {ALL_KEYS.length} repository fields captured
            </p>
          </div>
        </SectionCard>

        <Tabs defaultValue="identity">
          <TabsList>
            {GROUPS.map((g) => (
              <TabsTrigger key={g.tab} value={g.tab}>
                {g.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {GROUPS.map((g) => (
            <TabsContent key={g.tab} value={g.tab} className="mt-4">
              <SectionCard title={g.label}>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {g.fields.map((f) => (
                    <div key={f.key} className={f.long ? "md:col-span-2 xl:col-span-3" : undefined}>
                      <Label className="text-xs">{f.label}</Label>
                      {f.long ? (
                        <Textarea
                          className="mt-1"
                          rows={3}
                          value={form[f.key] ?? ""}
                          onChange={(e) => set(f.key, e.target.value)}
                        />
                      ) : (
                        <Input
                          className="mt-1"
                          value={form[f.key] ?? ""}
                          onChange={(e) => set(f.key, e.target.value)}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </SectionCard>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </div>
  );
}
