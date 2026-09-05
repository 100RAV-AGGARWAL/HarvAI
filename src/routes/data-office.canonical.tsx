import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useHarv } from "@/lib/harvai/store";
import {
  PageHeader,
  SectionCard,
  Field,
  EmptyState,
  StatCard,
} from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/harvai/ActionButton";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { fmtDate, lifecycleIndex, can, isTPA } from "@/lib/harvai/logic";
import { Crown, CheckCircle2, Undo2 } from "lucide-react";

export const Route = createFileRoute("/data-office/canonical")({
  head: () => ({
    meta: [
      { title: "Canonical Review — HarvAI Data Office" },
      {
        name: "description",
        content:
          "Approve or return repository records for canonical designation with a mandatory governance checklist and audit evidence.",
      },
      { property: "og:title", content: "HarvAI Canonical Review" },
      {
        property: "og:description",
        content: "Data Office Reviewer approvals for canonical repository records.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CanonicalPage,
});

const CHECKS = [
  "Identity metadata complete and verified",
  "Signature evidence present for all parties",
  "No unresolved duplicate candidates",
  "Retention and access classification applied",
  "Version lineage confirmed",
];

function CanonicalPage() {
  const { documents, role, transition, logAudit } = useHarv();
  const pending = useMemo(
    () =>
      documents.filter(
        (d) =>
          ["Pending Data Office Approval", "Ready to Publish", "Published"].includes(d.status) &&
          !d.canonical &&
          (!isTPA(d) || !!d.clientCopy),
      ),
    [documents],
  );
  const [selected, setSelected] = useState(pending[0]?.id ?? "");
  const [checked, setChecked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const doc = pending.find((d) => d.id === selected) ?? pending[0];
  const approver = can(role, "dataOfficeApprove");

  if (!doc)
    return (
      <div className="p-6">
        <EmptyState
          title="No records awaiting canonical review"
          description="All repository records are already designated."
          action={
            <Link to="/repository">
              <Button variant="outline">Open repository</Button>
            </Link>
          }
        />
      </div>
    );

  const toggle = (c: string) =>
    setChecked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));

  const approve = () => {
    if (!approver)
      return toast.error("Only a Data Office reviewer can approve canonical designation");
    if (checked.length < CHECKS.length)
      return toast.error("Complete every governance check before approval");
    transition(doc.id, "Canonical", {
      comment: note || "Canonical designation approved",
      action: "Canonical designation approved",
      patch: {
        canonical: true,
        published: true,
        locked: true,
        metadataCompleteness: 100,
      },
    });
    toast.success("Record designated canonical");
    setChecked([]);
    setNote("");
  };

  const returnRecord = () => {
    if (!approver) return toast.error("Only a Data Office reviewer can return canonical records");
    if (!note.trim()) return toast.error("A return reason is mandatory");
    transition(doc.id, "Metadata Completion in Progress", {
      comment: note,
      action: "Canonical review returned",
    });
    logAudit({ docId: doc.id, action: "Canonical review returned", comment: note });
    toast.info("Record returned to Data Office User");
    setNote("");
  };

  return (
    <div className="pb-12">
      <PageHeader
        title="Canonical Review"
        description="Final governance gate before a record becomes the canonical source of truth."
      />
      <div className="grid gap-4 px-6 py-6 sm:grid-cols-3">
        <StatCard label="Awaiting review" value={pending.length} tone="warning" />
        <StatCard
          label="Canonical records"
          value={documents.filter((d) => d.canonical).length}
          tone="success"
        />
        <StatCard
          label="Repository records"
          value={documents.filter((d) => lifecycleIndex(d.status) >= 7).length}
        />
      </div>

      <div className="grid gap-6 px-6 xl:grid-cols-[300px_minmax(0,1fr)]">
        <SectionCard title="Pending records">
          <ul className="space-y-1.5">
            {pending.map((d) => (
              <li key={d.id}>
                <button
                  onClick={() => setSelected(d.id)}
                  className={`w-full rounded-lg border p-2.5 text-left text-[12.5px] transition ${
                    d.id === doc.id ? "border-primary bg-accent" : "border-border hover:bg-muted"
                  }`}
                >
                  <span className="font-medium">{d.title}</span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    {d.id} · {d.status}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </SectionCard>

        <div className="space-y-6">
          <SectionCard title={doc.title} description={`${doc.id} · v${doc.version}`}>
            <div className="mb-4 flex flex-wrap gap-1.5">
              <StatusBadge status={doc.status} />
              <Pill tone="muted">Metadata {doc.metadataCompleteness}%</Pill>
            </div>
            <dl className="grid gap-4 sm:grid-cols-3">
              <Field label="Client" value={doc.client} />
              <Field label="Document type" value={doc.docType} />
              <Field label="Effective date" value={fmtDate(doc.effectiveDate)} />
              <Field
                label="ZS signature"
                value={
                  typeof doc.zsSignature === "string"
                    ? doc.zsSignature
                    : (doc.zsSignature?.name ?? "—")
                }
              />
              <Field
                label="Client signature"
                value={
                  typeof doc.clientSignature === "string"
                    ? doc.clientSignature
                    : (doc.clientSignature?.name ?? "—")
                }
              />
              <Field label="Function" value={doc.fn} />
            </dl>
          </SectionCard>

          <SectionCard
            title="Governance checklist"
            description="All checks are mandatory before canonical approval."
          >
            <ul className="space-y-2.5">
              {CHECKS.map((c) => (
                <li key={c} className="flex items-start gap-2.5">
                  <Checkbox
                    id={c}
                    checked={checked.includes(c)}
                    onCheckedChange={() => toggle(c)}
                  />
                  <label htmlFor={c} className="text-[12.5px] leading-5">
                    {c}
                  </label>
                </li>
              ))}
            </ul>
            <Textarea
              className="mt-4 min-h-24"
              placeholder="Reviewer comment"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <ActionButton
                size="sm"
                disabled={!approver}
                onAction={approve}
                pendingLabel="Approving..."
              >
                <Crown className="size-4" /> Approve as canonical
              </ActionButton>
              <ActionButton
                variant="outline"
                size="sm"
                disabled={!approver}
                onAction={returnRecord}
                pendingLabel="Returning..."
              >
                <Undo2 className="size-4" /> Return for correction
              </ActionButton>
              <Link to="/data-office/record/$docId" params={{ docId: doc.id }}>
                <Button variant="outline" size="sm">
                  <CheckCircle2 className="size-4" /> Open record
                </Button>
              </Link>
            </div>
            {!approver && (
              <p className="mt-3 text-[12px] text-muted-foreground">
                Only Data Office roles can approve canonical designation. Switch persona to
                continue.
              </p>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
