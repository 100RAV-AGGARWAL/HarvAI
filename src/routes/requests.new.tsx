import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, SectionCard } from "@/components/harvai/Primitives";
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
import { CLIENTS, HR_DOC_TYPES, LEGAL_DOC_TYPES, PROJECTS } from "@/lib/harvai/data";
import type { DocRequest } from "@/lib/harvai/types";
import { Send, Save } from "lucide-react";

export const Route = createFileRoute("/requests/new")({
  head: () => ({
    meta: [
      { title: "Raise Document Request — HarvAI" },
      {
        name: "description",
        content:
          "Raise a business request for a Legal or HR document, capturing purpose, counterparty, urgency and supporting files.",
      },
      { property: "og:title", content: "Raise a Document Request — HarvAI" },
      {
        property: "og:description",
        content: "Business intake into the HarvAI governed document lifecycle.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewRequest,
});

function NewRequest() {
  const { currentUser, users, addRequest, logAudit, notify } = useHarv();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: "",
    fn: "Legal" as "Legal" | "HR",
    docType: LEGAL_DOC_TYPES[0],
    purpose: "",
    client: CLIENTS[0],
    project: PROJECTS[0],
    projectCode: "P-9381",
    counterparty: "",
    neededBy: "2026-08-15",
    urgency: "Standard" as DocRequest["urgency"],
    comments: "",
    files: "",
  });
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const reviewer = users.find((u) => u.role === "General User Reviewer");
  const valid = form.title.trim().length > 3 && form.purpose.trim().length > 5;

  const submit = (status: DocRequest["status"]) => {
    const id = `REQ-2026-${Math.floor(100 + Math.random() * 899)}`;
    const at = new Date().toISOString().slice(0, 10);
    const request: DocRequest = {
      id,
      title: form.title,
      fn: form.fn,
      docType: form.docType,
      purpose: form.purpose,
      client: form.client,
      project: form.project,
      projectCode: form.projectCode,
      counterparty: form.counterparty,
      neededBy: form.neededBy,
      urgency: form.urgency,
      files: form.files ? form.files.split(",").map((f) => f.trim()) : [],
      comments: form.comments,
      requesterId: currentUser.id,
      reviewerId: reviewer?.id ?? "u-rebecca",
      status,
      createdAt: at,
      history: [
        {
          at,
          by: currentUser.name,
          action: status === "Request Draft" ? "Request saved as draft" : "Request submitted",
        },
      ],
    };
    addRequest(request);
    logAudit({
      requestId: id,
      action: status === "Request Draft" ? "Request drafted" : "Request submitted",
      next: status,
    });
    if (status === "Request Submitted") {
      notify({
        title: "New document request",
        body: `${form.title} (${id}) needs review.`,
        roles: ["General User Reviewer"],
        link: "/requests",
        tone: "info",
      });
    }
    toast.success(status === "Request Draft" ? "Draft saved" : "Request submitted", {
      description: id,
    });
    navigate({ to: "/requests", search: { queue: status === "Request Draft" ? "mine" : "mine" } });
  };

  return (
    <div className="pb-12">
      <PageHeader
        title="Raise Document Request"
        description="Business users cannot draft documents directly. Requests are reviewed and routed to Legal or HR, who draft from an approved template."
        meta={
          <>
            <Pill tone="navy">Business intake</Pill>
            <Pill tone="muted">Reviewer: {reviewer?.name ?? "Assigned automatically"}</Pill>
          </>
        }
      />

      <div className="space-y-6 px-6 py-6">
        <SectionCard title="Request details">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div className="md:col-span-2 xl:col-span-3">
              <Label className="text-xs">Request title</Label>
              <Input
                className="mt-1"
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder="e.g. NDA required for Northstar diligence workshop"
              />
            </div>
            <div>
              <Label className="text-xs">Owning function</Label>
              <Select
                value={form.fn}
                onValueChange={(v) => {
                  set("fn", v);
                  set("docType", v === "HR" ? HR_DOC_TYPES[0] : LEGAL_DOC_TYPES[0]);
                }}
              >
                <SelectTrigger className="mt-1 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Legal">Legal</SelectItem>
                  <SelectItem value="HR">HR</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Picker
              label="Document type"
              value={form.docType}
              onChange={(v) => set("docType", v)}
              options={form.fn === "HR" ? HR_DOC_TYPES : LEGAL_DOC_TYPES}
            />
            <Picker
              label="Urgency"
              value={form.urgency}
              onChange={(v) => set("urgency", v)}
              options={["Standard", "High", "Critical"]}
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
            <div>
              <Label className="text-xs">Project code</Label>
              <Input
                className="mt-1"
                value={form.projectCode}
                onChange={(e) => set("projectCode", e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Counterparty</Label>
              <Input
                className="mt-1"
                value={form.counterparty}
                onChange={(e) => set("counterparty", e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Needed by</Label>
              <Input
                className="mt-1"
                type="date"
                value={form.neededBy}
                onChange={(e) => set("neededBy", e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Supporting files (comma separated)</Label>
              <Input
                className="mt-1"
                value={form.files}
                onChange={(e) => set("files", e.target.value)}
                placeholder="Workshop_agenda.pdf"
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
            <div className="md:col-span-2 xl:col-span-3">
              <Label className="text-xs">Additional comments</Label>
              <Textarea
                className="mt-1"
                rows={2}
                value={form.comments}
                onChange={(e) => set("comments", e.target.value)}
              />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <ActionButton
              size="sm"
              disabled={!valid}
              onAction={() => submit("Request Submitted")}
              pendingLabel="Submitting..."
            >
              <Send className="size-4" /> Submit for review
            </ActionButton>
            <ActionButton
              size="sm"
              variant="outline"
              disabled={!form.title}
              onAction={() => submit("Request Draft")}
              pendingLabel="Saving..."
            >
              <Save className="size-4" /> Save as draft
            </ActionButton>
          </div>
        </SectionCard>
      </div>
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
  options: string[];
}) {
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="mt-1 h-9">
          <SelectValue />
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
