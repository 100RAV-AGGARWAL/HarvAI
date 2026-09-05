import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, SectionCard, EmptyState } from "@/components/harvai/Primitives";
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
import { can, fnForRole } from "@/lib/harvai/logic";
import type { Template } from "@/lib/harvai/types";
import { Library, Plus, Trash2, Save, Upload, FileText, Loader2 } from "lucide-react";

export const Route = createFileRoute("/templates/new")({
  head: () => ({
    meta: [
      { title: "Add Template — HarvAI Template Library" },
      {
        name: "description",
        content:
          "Publish a new governed document template to the HarvAI portal with clause structure, placeholders, ownership and reuse scope.",
      },
      { property: "og:title", content: "Add a Template — HarvAI" },
      {
        property: "og:description",
        content: "Create and publish reusable, governed document templates.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewTemplate,
});

const PLACEHOLDER_RE = /\{\{[a-z_]+\}\}/g;

type Clause = { heading: string; body: string };

/** Heuristic: numbered, ALL-CAPS or short title-like lines become clause headings. */
function looksLikeHeading(line: string) {
  if (line.length > 90) return false;
  if (/^(article|section|clause|schedule|annexure|appendix)\b/i.test(line)) return true;
  if (/^\d+(\.\d+)*[.)]?\s+\S/.test(line)) return true;
  if (/^[IVXLC]+[.)]\s+\S/.test(line)) return true;
  if (line === line.toUpperCase() && /[A-Z]{3}/.test(line) && !line.endsWith(".")) return true;
  return false;
}

/** Digitize raw Word text into clause structure. */
export function digitizeText(raw: string): Clause[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.replace(/\u00a0/g, " ").trim())
    .filter(Boolean);
  const clauses: Clause[] = [];
  for (const line of lines) {
    if (looksLikeHeading(line) || clauses.length === 0) {
      if (looksLikeHeading(line)) {
        clauses.push({ heading: line, body: "" });
        continue;
      }
      clauses.push({ heading: "1. Preamble", body: line });
      continue;
    }
    const last = clauses[clauses.length - 1]!;
    last.body = last.body ? `${last.body}\n\n${line}` : line;
  }
  // A leading title line with no body is the document title, not a clause.
  const body = clauses.length > 1 && !clauses[0]!.body ? clauses.slice(1) : clauses;
  return body
    .filter((c) => c.heading.trim())
    .map((c, i) => ({
      heading: /^\d/.test(c.heading) ? c.heading : `${i + 1}. ${c.heading}`,
      body: c.body || "—",
    }));
}

function NewTemplate() {
  const { role, currentUser, users, addTemplate, logAudit } = useHarv();
  const navigate = useNavigate();
  const roleFn = fnForRole(role);
  const [pickedFn, setPickedFn] = useState<"Legal" | "HR">(roleFn ?? "Legal");
  const fn = roleFn ?? pickedFn;
  const allowed = can(role, "manageTemplates");

  const [form, setForm] = useState({
    name: "",
    docType: (roleFn ?? "Legal") === "HR" ? HR_DOC_TYPES[0]! : LEGAL_DOC_TYPES[0]!,
    client: CLIENTS[0]!,
    project: PROJECTS[0]!,
    projectCode: "P-9381",
    jurisdiction: JURISDICTIONS[0]!,
    confidentiality: CONFIDENTIALITY[2]!,
    reuseScope: "Client-specific",
    reviewer:
      users.find(
        (u) => u.role === ((roleFn ?? "Legal") === "HR" ? "HR Reviewer" : "Legal Reviewer"),
      )?.name ?? "",
    effectiveDate: "2026-08-01",
    expirationDate: "2028-07-31",
    tags: "custom",
  });
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const [sections, setSections] = useState([
    {
      heading: "1. Parties",
      body: "This agreement is entered into as of {{effective_date}} by and between {{legal_entity}} and {{counterparty_name}}.",
    },
    { heading: "2. Scope", body: "Scope of work for {{project_name}}." },
  ]);

  const [sourceFile, setSourceFile] = useState<{
    name: string;
    size: number;
    clauses: number;
  } | null>(null);
  const [digitizing, setDigitizing] = useState(false);

  const handleUpload = async (file: File) => {
    if (!/\.(docx|txt|md)$/i.test(file.name)) {
      toast.error("Upload a .docx (or .txt) template file");
      return;
    }
    setDigitizing(true);
    try {
      let text = "";
      if (/\.docx$/i.test(file.name)) {
        const mammoth = await import("mammoth/mammoth.browser");
        const buf = await file.arrayBuffer();
        const res = await mammoth.extractRawText({ arrayBuffer: buf });
        text = res.value;
      } else {
        text = await file.text();
      }
      const clauses = digitizeText(text);
      if (!clauses.length) {
        toast.error("Could not read any clause text from that file");
        return;
      }
      setSections(clauses);
      setSourceFile({ name: file.name, size: file.size, clauses: clauses.length });
      setForm((f) => ({ ...f, name: f.name || file.name.replace(/\.[^.]+$/, "") }));
      toast.success("Template digitized", {
        description: `${clauses.length} clauses extracted from ${file.name}.`,
      });
    } catch {
      toast.error("Digitization failed", {
        description: "The file could not be read. Try re-saving it as .docx.",
      });
    } finally {
      setDigitizing(false);
    }
  };

  if (!allowed)
    return (
      <div className="px-6 py-10">
        <EmptyState
          title="Template authoring is restricted"
          description="Legal Counsel, HR Users and Platform Administrators can publish templates. Switch persona to continue."
        />
      </div>
    );

  const placeholders = Array.from(
    new Set(sections.flatMap((s) => s.body.match(PLACEHOLDER_RE) ?? [])),
  );

  const save = (status: Template["status"]) => {
    if (form.name.trim().length < 3) return toast.error("Give the template a descriptive name");
    if (!sections.length || sections.some((s) => !s.heading.trim() || !s.body.trim()))
      return toast.error("Every clause needs a heading and body");
    const template: Template = {
      id: `t-custom-${Date.now().toString(36)}`,
      name: form.name,
      client: form.client,
      project: form.project,
      projectCode: form.projectCode,
      docType: form.docType,
      fn,
      jurisdiction: form.jurisdiction,
      version: "1.0",
      owner: currentUser.name,
      reviewer: form.reviewer,
      effectiveDate: form.effectiveDate,
      expirationDate: form.expirationDate,
      status,
      confidentiality: form.confidentiality,
      reuseScope: form.reuseScope,
      tags: form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      updatedAt: new Date().toISOString().slice(0, 10),
      lastUsed: "—",
      placeholders,
      sections,
    };
    addTemplate(template);
    logAudit({
      action: `Template ${status === "Approved" ? "published" : "saved as draft"}`,
      comment: `${template.name} v1.0 (${fn})`,
    });
    toast.success(
      status === "Approved" ? "Template published to the portal" : "Template saved as draft",
    );
    navigate({ to: "/templates" });
  };

  return (
    <div className="pb-12">
      <PageHeader
        title="Add a template"
        description="Publish a reusable, governed template to the HarvAI portal. Placeholders are detected automatically from clause text."
        meta={
          <>
            <Pill tone="navy">{fn} function</Pill>
            <Pill tone="teal">
              <Library className="size-3" /> Template library
            </Pill>
          </>
        }
        actions={
          <>
            <ActionButton
              variant="outline"
              size="sm"
              onAction={() => save("Draft")}
              pendingLabel="Saving..."
            >
              <Save className="size-4" /> Save as draft
            </ActionButton>
            <ActionButton size="sm" onAction={() => save("Approved")} pendingLabel="Publishing...">
              <Plus className="size-4" /> Publish template
            </ActionButton>
          </>
        }
      />

      <div className="grid gap-6 px-6 py-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <SectionCard
            title="Upload template document"
            description="Upload the existing Word template (.docx). HarvAI digitizes it into editable clauses — metadata below stays yours to set."
          >
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface px-4 py-8 text-center transition hover:border-navy">
              <input
                type="file"
                accept=".docx,.txt,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void handleUpload(f);
                }}
              />
              {digitizing ? (
                <Loader2 className="size-6 animate-spin text-navy" />
              ) : (
                <Upload className="size-6 text-muted-foreground" />
              )}
              <p className="text-sm font-medium text-foreground">
                {digitizing ? "Digitizing document…" : "Drop in or browse for a .docx template"}
              </p>
              <p className="text-[11.5px] text-muted-foreground">
                Headings and numbered clauses are detected automatically; {"{{placeholders}}"} in
                the file are preserved.
              </p>
            </label>
            {sourceFile && (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[12.5px]">
                <FileText className="size-4 text-navy" />
                <span className="font-medium">{sourceFile.name}</span>
                <Pill tone="muted">{(sourceFile.size / 1024).toFixed(0)} KB</Pill>
                <Pill tone="success">{sourceFile.clauses} clauses digitized</Pill>
              </div>
            )}
          </SectionCard>

          <SectionCard title="Template identity">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <Label className="text-xs">Template name</Label>
                <Input
                  className="mt-1"
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder="e.g. Mutual NDA — Standard Playbook"
                />
              </div>
              {!roleFn && (
                <Pick
                  label="Owning function"
                  value={pickedFn}
                  onChange={(v) => {
                    const next = v as "Legal" | "HR";
                    setPickedFn(next);
                    set("docType", next === "HR" ? HR_DOC_TYPES[0]! : LEGAL_DOC_TYPES[0]!);
                  }}
                  options={["Legal", "HR"]}
                />
              )}
              <Pick
                label="Document type"
                value={form.docType}
                onChange={(v) => set("docType", v)}
                options={fn === "HR" ? HR_DOC_TYPES : LEGAL_DOC_TYPES}
              />
              <Pick
                label="Client"
                value={form.client}
                onChange={(v) => set("client", v)}
                options={CLIENTS}
              />
              <Pick
                label="Project"
                value={form.project}
                onChange={(v) => set("project", v)}
                options={PROJECTS}
              />
              <Txt
                label="Project code"
                value={form.projectCode}
                onChange={(v) => set("projectCode", v)}
              />
              <Pick
                label="Jurisdiction"
                value={form.jurisdiction}
                onChange={(v) => set("jurisdiction", v)}
                options={JURISDICTIONS}
              />
              <Pick
                label="Confidentiality"
                value={form.confidentiality}
                onChange={(v) => set("confidentiality", v)}
                options={CONFIDENTIALITY}
              />
              <Pick
                label="Reuse scope"
                value={form.reuseScope}
                onChange={(v) => set("reuseScope", v)}
                options={["Client-specific", "Project-specific", "Global reuse", "Single use"]}
              />
              <Txt
                label="Assigned reviewer"
                value={form.reviewer}
                onChange={(v) => set("reviewer", v)}
              />
              <Txt
                label="Effective date"
                type="date"
                value={form.effectiveDate}
                onChange={(v) => set("effectiveDate", v)}
              />
              <Txt
                label="Expiration date"
                type="date"
                value={form.expirationDate}
                onChange={(v) => set("expirationDate", v)}
              />
              <Txt
                label="Tags (comma separated)"
                value={form.tags}
                onChange={(v) => set("tags", v)}
              />
            </div>
          </SectionCard>

          <SectionCard
            title="Clause structure"
            description="Use {{placeholder}} tokens — they are resolved from document metadata at creation time."
            actions={
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setSections((p) => [...p, { heading: `${p.length + 1}. New clause`, body: "" }])
                }
              >
                <Plus className="size-4" /> Add clause
              </Button>
            }
          >
            <div className="space-y-4">
              {sections.map((s, i) => (
                <div key={i} className="rounded-lg border border-border p-3">
                  <div className="flex gap-2">
                    <Input
                      value={s.heading}
                      onChange={(e) =>
                        setSections((p) =>
                          p.map((x, j) => (j === i ? { ...x, heading: e.target.value } : x)),
                        )
                      }
                      placeholder="Clause heading"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-danger"
                      onClick={() => setSections((p) => p.filter((_, j) => j !== i))}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                  <Textarea
                    className="mt-2 min-h-24"
                    value={s.body}
                    onChange={(e) =>
                      setSections((p) =>
                        p.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)),
                      )
                    }
                    placeholder="Clause text with {{placeholders}}"
                  />
                </div>
              ))}
            </div>
          </SectionCard>
        </div>

        <div className="space-y-6">
          <SectionCard
            title="Detected placeholders"
            description="Automatically extracted from the clause text."
          >
            {placeholders.length === 0 ? (
              <p className="text-[12.5px] text-muted-foreground">No placeholders yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {placeholders.map((p) => (
                  <Pill key={p} tone="muted">
                    {p}
                  </Pill>
                ))}
              </div>
            )}
          </SectionCard>
          <SectionCard title="Governance">
            <ul className="space-y-2 text-[12.5px] text-muted-foreground">
              <li>
                Published templates become selectable in document creation for the {fn} function.
              </li>
              <li>Drafts stay private to the template library until approved.</li>
              <li>Every template action is written to the audit trail.</li>
            </ul>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

function Txt({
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

function Pick({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
}) {
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="mt-1 h-9">
          <SelectValue placeholder="Select" />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
