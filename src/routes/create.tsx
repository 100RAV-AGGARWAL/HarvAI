import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useHarv, nextId } from "@/lib/harvai/store";
import { PageHeader, SectionCard, Field, EmptyState } from "@/components/harvai/Primitives";
import { Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/harvai/ActionButton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CLIENTS,
  CONFIDENTIALITY,
  HR_DOC_TYPES,
  JURISDICTIONS,
  LEGAL_DOC_TYPES,
  PROJECTS,
} from "@/lib/harvai/data";
import { fnForRole, isTPA, reuseMatchScore } from "@/lib/harvai/logic";
import type {
  BusinessFunction,
  HarvDocument,
  PublicationRoute,
  Template,
} from "@/lib/harvai/types";
import {
  FilePlus2,
  ArrowRight,
  ArrowLeft,
  Check,
  FileText,
  GitBranch,
  Library,
  Link2,
  Plus,
} from "lucide-react";

/** Synthetic template used when an author starts from a blank document. */
const blankTemplate = (fn: BusinessFunction): Template => ({
  id: "blank",
  name: "Blank document",
  client: CLIENTS[0]!,
  project: PROJECTS[0]!,
  projectCode: "P-9381",
  docType: fn === "HR" ? HR_DOC_TYPES[0]! : LEGAL_DOC_TYPES[0]!,
  fn,
  jurisdiction: JURISDICTIONS[0]!,
  version: "1.0",
  owner: "—",
  reviewer: "—",
  effectiveDate: "",
  expirationDate: "",
  status: "Draft",
  confidentiality: CONFIDENTIALITY[2]!,
  reuseScope: "Single use",
  tags: ["blank"],
  updatedAt: "",
  lastUsed: "",
  placeholders: [
    "{{client_name}}",
    "{{project_name}}",
    "{{counterparty_name}}",
    "{{effective_date}}",
    "{{legal_entity}}",
  ],
  sections: [
    {
      heading: "1. Parties",
      body: "This agreement is entered into as of {{effective_date}} by and between {{legal_entity}} and {{counterparty_name}}.",
    },
    { heading: "2. Scope", body: "Describe the scope of the arrangement for {{project_name}}." },
    { heading: "3. Term", body: "Set out the term, renewal and termination mechanics." },
    {
      heading: "4. Governing Law",
      body: "This agreement is governed by the laws of {{jurisdiction}}.",
    },
    {
      heading: "5. Signatures",
      body: "Executed by the duly authorised representatives of both parties.",
    },
  ],
});

export const Route = createFileRoute("/create")({
  head: () => ({
    meta: [
      { title: "Create Document — HarvAI" },
      {
        name: "description",
        content:
          "Create a governed document from an approved HarvAI template, mapping metadata into placeholders before drafting.",
      },
      { property: "og:title", content: "Create Document — HarvAI" },
      {
        property: "og:description",
        content: "Template-based document creation with governed metadata capture.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CreateDocument,
});

const STEPS = ["Select template", "Document metadata", "Placeholder mapping", "Confirm"];

function CreateDocument() {
  const { templates, documents, currentUser, role, users, addDocument, logAudit, notify } =
    useHarv();
  const navigate = useNavigate();
  const fn = fnForRole(role);
  const [step, setStep] = useState(0);
  const [templateId, setTemplateId] = useState("");
  const [linkSourceId, setLinkSourceId] = useState("");

  const available = useMemo(
    () => templates.filter((t) => (!fn || t.fn === fn) && t.status !== "Expired"),
    [templates, fn],
  );
  const template =
    templateId === "blank" && fn ? blankTemplate(fn) : available.find((t) => t.id === templateId);

  const docTypes = fn === "HR" ? HR_DOC_TYPES : LEGAL_DOC_TYPES;
  const reviewers = users.filter((u) =>
    fn === "HR" ? u.role === "HR Reviewer" : u.role === "Legal Reviewer",
  );
  const signatories = users.filter((u) => u.role === "Authorized ZS Signatory");

  const [form, setForm] = useState({
    title: "",
    docType: docTypes[0],
    client: CLIENTS[0],
    project: PROJECTS[0],
    projectCode: "P-9381",
    counterparty: "",
    reviewerId: "",
    zsSignatoryId: "",
    clientSignatory: "",
    jurisdiction: JURISDICTIONS[0],
    confidentiality: CONFIDENTIALITY[2],
    effectiveDate: "2026-08-01",
    expirationDate: "2028-07-31",
    dueDate: "2026-08-08",
    commercialValue: "Not applicable",
    purpose: "",
    dataSet: "",
  });
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  // Only third-party agreements (TPA) route through Data Office handoff + approval.
  const publicationRoute: PublicationRoute = isTPA({ docType: form.docType ?? "" })
    ? "Data Office"
    : "Direct";

  const reuseCandidates = useMemo(
    () =>
      documents
        .map((candidate) => ({
          candidate,
          score: reuseMatchScore({ ...form, templateId }, candidate),
        }))
        .filter(({ score }) => score >= 55)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5),
    [documents, form, templateId],
  );

  if (!fn) {
    return (
      <div className="px-6 py-10">
        <EmptyState
          title="Document creation is restricted"
          description="Only Legal Counsel and HR Users can create documents from templates. Switch role to continue."
        />
      </div>
    );
  }

  const placeholderValues: Record<string, string> = {
    "{{client_name}}": form.client,
    "{{project_name}}": form.project,
    "{{project_code}}": form.projectCode,
    "{{counterparty_name}}": form.counterparty || "—",
    "{{effective_date}}": form.effectiveDate,
    "{{expiration_date}}": form.expirationDate,
    "{{jurisdiction}}": form.jurisdiction,
    "{{legal_entity}}": "ZS Associates, Inc.",
    "{{zs_signatory}}":
      users.find((u) => u.id === form.zsSignatoryId)?.name ?? "Pending assignment",
    "{{client_signatory}}": form.clientSignatory || "Pending",
    "{{document_id}}": "Generated on creation",
    "{{employee_name}}": form.counterparty || "—",
    "{{data_set}}": form.dataSet || "Not specified",
  };

  const canNext =
    step === 0
      ? !!template
      : step === 1
        ? form.title.trim().length > 2
        : step === 2 && linkSourceId && publicationRoute !== "Data Office"
          ? !!form.reviewerId
          : true;

  const create = () => {
    if (!template) return;
    const id = `DOC-2026-${Math.floor(1000 + Math.random() * 8999)}`;
    const now = new Date().toISOString();
    const source = reuseCandidates.find(
      ({ candidate }) => candidate.id === linkSourceId,
    )?.candidate;
    const linking = !!source;
    const doc: HarvDocument = {
      id,
      title: form.title,
      docType: form.docType,
      fn,
      client: form.client,
      project: form.project,
      projectCode: form.projectCode,
      counterparty: form.counterparty,
      ownerId: currentUser.id,
      reviewerId: form.reviewerId,
      zsSignatoryId: form.zsSignatoryId,
      clientSignatory: form.clientSignatory,
      status: linking ? "Pending Link Approval" : "Draft",
      version: linking ? source.version : "0.1",
      jurisdiction: form.jurisdiction,
      effectiveDate: form.effectiveDate,
      expirationDate: form.expirationDate,
      confidentiality: form.confidentiality,
      commercialValue: form.commercialValue,
      purpose: form.purpose,
      dataSet: form.dataSet,
      templateId: template.id,
      publicationRoute,
      risk: "Medium",
      dueDate: form.dueDate,
      createdAt: now,
      updatedAt: now,
      locked: linking,
      canonical: false,
      metadataCompleteness: 62,
      sections: template.sections.map((s, i) => ({
        id: nextId("s"),
        heading: s.heading,
        body: Object.entries(placeholderValues).reduce(
          (acc, [k, v]) => acc.split(k).join(v),
          s.body,
        ),
        tracked: i === 0 ? false : undefined,
      })),
      comments: [],
      versions: [
        {
          id: nextId("v"),
          number: "0.1",
          label: "Initial draft from template",
          file: `${form.title.replace(/\s+/g, "_")}_v0.1.docx`,
          createdBy: currentUser.name,
          createdAt: now.slice(0, 10),
          status: "Draft",
          comment:
            template.id === "blank"
              ? "Created as a blank document"
              : `Created from ${template.name} v${template.version}`,
        },
      ],
      suggestions: [],
      ...(source
        ? {
            sections: source.sections,
            versions: source.versions,
            zsSignature: source.zsSignature,
            clientSignature: source.clientSignature,
            clientCopy: source.clientCopy,
            verification: source.verification,
            record: source.record,
            metadataCompleteness: source.metadataCompleteness,
            linkage: {
              id: nextId("link"),
              sourceDocumentId: source.id,
              requestedAt: now,
              requestedBy: currentUser.name,
              approvalRoute: isTPA(source) ? "Data Office" : "Reviewer",
              approvalStatus: "Pending",
              approverId: isTPA(source) ? undefined : form.reviewerId,
            },
          }
        : {}),
    };
    addDocument(doc);
    logAudit({
      docId: id,
      action: linking ? "Record reuse link requested" : "Document created from template",
      next: linking ? "Pending Link Approval" : "Draft",
      version: doc.version,
      comment: linking
        ? `${id} linked to executed source ${source.id} for project ${form.projectCode}`
        : `${template.name} v${template.version}`,
    });
    notify({
      title: linking ? "Record link approval required" : "New draft created",
      body: linking
        ? `${id} requests reuse of ${source.id} for ${form.projectCode}.`
        : `${form.title} (${id}) is now in drafting.`,
      roles: linking
        ? isTPA(source)
          ? ["Data Office Reviewer"]
          : [fn === "Legal" ? "Legal Reviewer" : "HR Reviewer"]
        : [role],
      link: linking ? `/documents/${id}` : `/editor/${id}`,
      tone: linking ? "warning" : "info",
    });
    toast.success(linking ? "Link request created" : "Document created", {
      description: linking
        ? `${id} is awaiting one ${isTPA(source) ? "Data Office" : "reviewer"} approval.`
        : `${id} is ready for drafting.`,
    });
    navigate({ to: "/editor/$docId", params: { docId: id } });
  };

  return (
    <div className="pb-12">
      <PageHeader
        title={`Create ${fn} Document`}
        description="Documents can only originate from an approved template. Metadata captured here drives placeholder mapping and the repository record."
        meta={
          <>
            <Pill tone="navy">{fn} function</Pill>
            <Pill tone="teal">Template-governed</Pill>
            <Pill tone="muted">
              Step {step + 1} of {STEPS.length}
            </Pill>
          </>
        }
      />

      <div className="space-y-6 px-6 py-6">
        <div className="flex flex-wrap items-center gap-2">
          {STEPS.map((s, i) => (
            <button
              key={s}
              onClick={() => i < step && setStep(i)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                i === step
                  ? "border-navy bg-navy text-navy-foreground"
                  : i < step
                    ? "border-success/40 bg-success-soft text-success"
                    : "border-border bg-card text-muted-foreground"
              }`}
            >
              {i < step ? <Check className="size-3.5" /> : <span>{i + 1}</span>}
              {s}
            </button>
          ))}
        </div>

        {step === 0 && (
          <SectionCard
            title="How do you want to start?"
            description="Start from an approved template, from a blank document, or add your own template to the portal."
          >
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              <button
                onClick={() => {
                  setTemplateId("blank");
                  setForm((f) => ({ ...f, title: f.title || `${f.docType} — ${f.client}` }));
                }}
                className={`rounded-xl border border-dashed p-4 text-left transition hover:shadow-card ${
                  templateId === "blank" ? "border-navy ring-2 ring-ring" : "border-border bg-card"
                }`}
              >
                <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <FileText className="size-4" /> Blank document
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Start with a skeleton structure and draft freely.
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Pill tone="muted">No playbook baseline</Pill>
                </div>
              </button>
              <button
                onClick={() => navigate({ to: "/templates/new" })}
                className="rounded-xl border border-dashed border-border bg-card p-4 text-left transition hover:shadow-card"
              >
                <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Plus className="size-4" /> Add a custom template
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Publish your own template to the portal, then create from it.
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Pill tone="teal">
                    <Library className="size-3" /> Template library
                  </Pill>
                </div>
              </button>
              {available.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setTemplateId(t.id);
                    setForm((f) => ({
                      ...f,
                      title: `${t.docType} — ${t.client}`,
                      docType: t.docType,
                      client: t.client,
                      project: t.project,
                      projectCode: t.projectCode,
                      jurisdiction: t.jurisdiction,
                      confidentiality: t.confidentiality,
                    }));
                  }}
                  className={`rounded-xl border p-4 text-left transition hover:shadow-card ${
                    templateId === t.id ? "border-navy ring-2 ring-ring" : "border-border bg-card"
                  }`}
                >
                  <p className="text-sm font-semibold text-foreground">{t.name}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {t.docType} · v{t.version} · {t.jurisdiction}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Pill tone="success">{t.status}</Pill>
                    <Pill tone="muted">{t.reuseScope}</Pill>
                  </div>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    {t.placeholders.length} placeholders · last used {t.lastUsed}
                  </p>
                </button>
              ))}
            </div>
          </SectionCard>
        )}

        {step === 1 && (
          <SectionCard
            title="Document metadata"
            description="Capture the details needed for review routing and the document record. Project code can be added later before sign-off."
          >
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <div className="md:col-span-2 xl:col-span-3">
                <Label className="text-xs">
                  Document title <span className="text-danger">*</span>
                </Label>
                <Input
                  className="mt-1"
                  value={form.title}
                  onChange={(e) => set("title", e.target.value)}
                />
              </div>
              <Picker
                label="Document type"
                value={form.docType}
                onChange={(v) => set("docType", v)}
                options={docTypes}
              />
              <Picker
                label="Client"
                value={form.client}
                onChange={(v) => set("client", v)}
                options={CLIENTS}
              />
              <Picker
                label="Project"
                value={form.project}
                onChange={(v) => set("project", v)}
                options={PROJECTS}
              />
              <TextField
                label="Project code (optional for now)"
                value={form.projectCode}
                onChange={(v) => set("projectCode", v)}
              />
              <TextField
                label="Counterparty / employee"
                value={form.counterparty}
                onChange={(v) => set("counterparty", v)}
              />
              <Picker
                label="Assigned reviewer"
                value={form.reviewerId}
                onChange={(v) => set("reviewerId", v)}
                options={reviewers.map((r) => ({ value: r.id, label: `${r.name} · ${r.title}` }))}
              />
              <Picker
                label="ZS signatory"
                value={form.zsSignatoryId}
                onChange={(v) => set("zsSignatoryId", v)}
                options={signatories.map((r) => ({ value: r.id, label: `${r.name} · ${r.title}` }))}
              />
              <TextField
                label="Client signatory"
                value={form.clientSignatory}
                onChange={(v) => set("clientSignatory", v)}
              />
              <Picker
                label="Jurisdiction"
                value={form.jurisdiction}
                onChange={(v) => set("jurisdiction", v)}
                options={JURISDICTIONS}
              />
              <Picker
                label="Confidentiality"
                value={form.confidentiality}
                onChange={(v) => set("confidentiality", v)}
                options={CONFIDENTIALITY}
              />
              <TextField
                label="Effective date"
                type="date"
                value={form.effectiveDate}
                onChange={(v) => set("effectiveDate", v)}
              />
              <TextField
                label="Expiration date"
                type="date"
                value={form.expirationDate}
                onChange={(v) => set("expirationDate", v)}
              />
              <TextField
                label="Review due date"
                type="date"
                value={form.dueDate}
                onChange={(v) => set("dueDate", v)}
              />
              <TextField
                label="Commercial value"
                value={form.commercialValue}
                onChange={(v) => set("commercialValue", v)}
              />
              <div className="md:col-span-2 xl:col-span-3 rounded-lg border border-border bg-surface px-3 py-2.5">
                <Label className="text-xs">Publication route (derived from document type)</Label>
                <p className="mt-1 text-[12.5px] font-medium">
                  {publicationRoute === "Data Office"
                    ? "Data Office handoff and approval required"
                    : "Direct publication by the owning function"}
                </p>
                <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                  {publicationRoute === "Data Office"
                    ? "TPA (Third Party Agreement) documents must be handed off to the Data Office for metadata completion, validation and approval before publication."
                    : "Non-TPA documents skip the Data Office step — the owning function publishes to the repository once client sign-off is verified."}
                </p>
              </div>
              <div className="md:col-span-2 xl:col-span-3">
                <Label className="text-xs">Dataset / data domain</Label>
                <Input
                  className="mt-1"
                  value={form.dataSet}
                  onChange={(e) => set("dataSet", e.target.value)}
                  placeholder="e.g. claims data, CRM analytics, clinical operations"
                />
              </div>
              <div className="md:col-span-2 xl:col-span-3">
                <Label className="text-xs">Purpose / business context</Label>
                <Textarea
                  className="mt-1"
                  rows={3}
                  value={form.purpose}
                  onChange={(e) => set("purpose", e.target.value)}
                />
              </div>
            </div>
          </SectionCard>
        )}

        {step === 2 && template && (
          <div className="space-y-6">
            <SectionCard
              title="Related executed records"
              description="We compared client, vendor, document type, template, dataset and use case. Select an executed agreement to reuse, or continue with a new document."
            >
              <button
                type="button"
                onClick={() => setLinkSourceId("")}
                className={`mb-3 w-full rounded-lg border p-3 text-left ${!linkSourceId ? "border-primary bg-accent" : "border-border"}`}
              >
                <p className="flex items-center gap-2 text-[13px] font-medium">
                  <FilePlus2 className="size-4" /> Create a new agreement
                </p>
                <p className="mt-1 text-[11.5px] text-muted-foreground">
                  Continue through drafting, review and signatures.
                </p>
              </button>
              {reuseCandidates.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-4 py-5 text-center text-[12.5px] text-muted-foreground">
                  No reusable executed agreement matches this metadata.
                </p>
              ) : (
                <div className="grid gap-3 lg:grid-cols-2">
                  {reuseCandidates.map(({ candidate, score }) => (
                    <button
                      type="button"
                      key={candidate.id}
                      onClick={() => setLinkSourceId(candidate.id)}
                      className={`rounded-lg border p-3 text-left transition ${linkSourceId === candidate.id ? "border-teal bg-teal/5 ring-1 ring-teal" : "border-border hover:bg-muted/50"}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[13px] font-medium">{candidate.title}</p>
                        <Pill tone={score >= 80 ? "success" : "teal"}>{score}% match</Pill>
                      </div>
                      <p className="mt-1 text-[11.5px] text-muted-foreground">
                        {candidate.id} · {candidate.counterparty} · {candidate.projectCode}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Pill tone="muted">Same client</Pill>
                        <Pill tone="muted">Same document type</Pill>
                        {candidate.templateId === templateId && (
                          <Pill tone="muted">Same template</Pill>
                        )}
                      </div>
                      <p className="mt-2 flex items-center gap-1.5 text-[11.5px] font-medium text-teal">
                        <Link2 className="size-3.5" /> Reuse for{" "}
                        {form.projectCode || "this project"}
                      </p>
                    </button>
                  ))}
                </div>
              )}
              {linkSourceId && (
                <div className="mt-4 rounded-lg border border-info/25 bg-info-soft px-3 py-2 text-[12px] text-info">
                  <p className="flex items-center gap-2 font-medium">
                    <GitBranch className="size-4" /> One governed link approval will be requested.
                  </p>
                  <p className="mt-1">
                    {publicationRoute === "Data Office"
                      ? "A Data Office Reviewer approves TPA reuse."
                      : `The selected reviewer, ${users.find((user) => user.id === form.reviewerId)?.name ?? "not yet assigned"}, approves this reuse.`}{" "}
                    No new document signature is required.
                  </p>
                </div>
              )}
            </SectionCard>
            <SectionCard
              title="Placeholder mapping"
              description="Template placeholders resolved from the metadata captured above."
            >
              <div className="overflow-hidden rounded-lg border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-surface text-[11px] uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left">Placeholder</th>
                      <th className="px-3 py-2 text-left">Mapped source</th>
                      <th className="px-3 py-2 text-left">Resolved value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {template.placeholders.map((p) => (
                      <tr key={p} className="border-t border-border">
                        <td className="px-3 py-2 font-mono text-[12px]">{p}</td>
                        <td className="px-3 py-2 text-[12.5px] text-muted-foreground">
                          Document metadata
                        </td>
                        <td className="px-3 py-2 text-[12.5px]">
                          {placeholderValues[p] ?? "Manual entry in editor"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>
        )}

        {step === 3 && template && (
          <SectionCard
            title="Confirm and create"
            description="A draft version 0.1 will be created and the action recorded in the audit trail."
          >
            <dl className="grid gap-4 md:grid-cols-3">
              <Field label="Template" value={`${template.name} v${template.version}`} />
              <Field label="Title" value={form.title} />
              <Field label="Document type" value={form.docType} />
              <Field label="Client / Project" value={`${form.client} · ${form.project}`} />
              <Field label="Reviewer" value={users.find((u) => u.id === form.reviewerId)?.name} />
              <Field
                label="ZS signatory"
                value={users.find((u) => u.id === form.zsSignatoryId)?.name}
              />
              <Field label="Jurisdiction" value={form.jurisdiction} />
              <Field label="Confidentiality" value={form.confidentiality} />
              <Field label="Review due" value={form.dueDate} />
              <Field label="Dataset" value={form.dataSet || "Not specified"} />
              <Field
                label="Creation mode"
                value={
                  linkSourceId ? `Reuse ${linkSourceId} with one link approval` : "New agreement"
                }
              />
              <Field
                label="Publication route"
                value={
                  publicationRoute === "Direct"
                    ? "Direct publication by owning function (no Data Office step)"
                    : "Data Office handoff and approval (TPA)"
                }
              />
            </dl>
          </SectionCard>
        )}

        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            disabled={step === 0}
            onClick={() => setStep((s) => s - 1)}
          >
            <ArrowLeft className="size-4" /> Back
          </Button>
          {step < STEPS.length - 1 ? (
            <Button size="sm" disabled={!canNext} onClick={() => setStep((s) => s + 1)}>
              Continue <ArrowRight className="size-4" />
            </Button>
          ) : (
            <ActionButton
              size="sm"
              onAction={create}
              pendingLabel={linkSourceId ? "Creating link..." : "Creating draft..."}
            >
              {linkSourceId ? <GitBranch className="size-4" /> : <FilePlus2 className="size-4" />}{" "}
              {linkSourceId ? "Create link request" : "Create draft and open editor"}
            </ActionButton>
          )}
        </div>
      </div>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <Input
        className="mt-1"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function Picker({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: (string | { value: string; label: string })[];
}) {
  const opts = options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="mt-1 h-9">
          <SelectValue placeholder="Select" />
        </SelectTrigger>
        <SelectContent>
          {opts.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
