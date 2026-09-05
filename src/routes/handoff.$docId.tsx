import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useHarv } from "@/lib/harvai/store";
import {
  PageHeader,
  SectionCard,
  Field,
  EmptyState,
  Stepper,
} from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { can, fmtDate, isTPA, missingHandoffFields, waitForProcessing } from "@/lib/harvai/logic";
import { PackageCheck, Lock, Loader2 } from "lucide-react";

export const Route = createFileRoute("/handoff/$docId")({
  head: ({ params }) => ({
    meta: [
      { title: `Data Office Handoff — ${params.docId} · HarvAI` },
      {
        name: "description",
        content:
          "Controlled handoff of a verified, fully signed document to the Data Office, transferring record ownership and locking the lifecycle package.",
      },
      { property: "og:title", content: "HarvAI Data Office Handoff" },
      {
        property: "og:description",
        content: "Transfer ownership of a verified signed document to the Data Office.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HandoffScreen,
});

const PACKAGE = [
  "Final ZS-signed document",
  "Client-signed returned copy",
  "Verification outcome and checklist",
  "Approval and signature audit trail",
  "Version lineage from draft to signed original",
];

function HandoffScreen() {
  const { docId } = Route.useParams();
  const { getDoc, transition, role, currentUser, users, notify } = useHarv();
  const navigate = useNavigate();
  const doc = getDoc(docId);
  const [assignee, setAssignee] = useState("");
  const [note, setNote] = useState("");
  const [ack, setAck] = useState(false);
  const [processing, setProcessing] = useState(false);

  if (!doc)
    return (
      <div className="p-6">
        <EmptyState
          title="Document not found"
          description="This document is not available to your role."
        />
      </div>
    );

  const tpa = isTPA(doc);
  const missingFields = missingHandoffFields(doc);
  const dataOffice = users.filter((u) => u.role === "Data Office User");
  const allowed = can(role, "handoff", doc);
  const canSubmit = allowed && missingFields.length === 0;
  const alreadyHandedOff = !!doc.handoff;

  const submit = async () => {
    if (missingFields.length) {
      toast.error("Complete mandatory fields before handoff", {
        description: missingFields.join(", "),
      });
      return;
    }
    setProcessing(true);
    await waitForProcessing();
    const handoffId = `HO-2026-${Math.floor(100 + Math.random() * 899)}`;
    transition(doc.id, "Handed Off to Data Office", {
      action: "Handed off to Data Office",
      comment: note || "Verified package transferred to Data Office.",
      patch: {
        locked: true,
        handoff: {
          id: handoffId,
          at: new Date().toISOString(),
          by: currentUser.name,
          assignee: users.find((u) => u.id === assignee)?.name,
        },
      },
    });
    notify({
      title: "New Data Office handoff",
      body: `${doc.title} (${doc.id}) handed off as ${handoffId}.`,
      roles: ["Data Office User", "Data Office Reviewer"],
      link: `/documents/${doc.id}`,
      tone: "info",
    });
    toast.success("Handed off to Data Office", { description: handoffId });
    setProcessing(false);
    navigate({ to: "/documents", search: { queue: "handed-off" } });
  };

  return (
    <div className="pb-12">
      <PageHeader
        title="Controlled Data Office Handoff"
        description="After handoff the document becomes read-only for the originating function. Record ownership transfers to the Data Office."
        meta={
          <>
            <StatusBadge status={doc.status} />
            <Pill tone="navy">{doc.id}</Pill>
            <Pill tone="muted">v{doc.version}</Pill>
            {doc.verification && (
              <Pill tone="success">Verification: {doc.verification.outcome}</Pill>
            )}
          </>
        }
        actions={
          <Link to="/documents/$docId" params={{ docId: doc.id }}>
            <Button variant="outline" size="sm">
              Open document record
            </Button>
          </Link>
        }
      />

      <div className="space-y-6 px-6 py-6">
        <SectionCard title="Lifecycle position">
          <Stepper status={doc.status} tpa={tpa} />
        </SectionCard>

        <div className="grid gap-6 xl:grid-cols-3">
          <SectionCard
            className="xl:col-span-2"
            title="Handoff package"
            description="Everything transferred to the Data Office with this handoff."
          >
            <ul className="space-y-2">
              {(tpa
                ? PACKAGE.filter(
                    (p) => !p.startsWith("Client-signed") && !p.startsWith("Verification"),
                  )
                : PACKAGE
              ).map((p) => (
                <li key={p} className="flex items-center gap-2 text-[13px] text-foreground">
                  <PackageCheck className="size-4 text-success" />
                  {p}
                </li>
              ))}
            </ul>
            <dl className="mt-5 grid gap-4 md:grid-cols-3">
              <Field label="Title" value={doc.title} />
              <Field label="Document type" value={doc.docType} />
              <Field label="Client / Project" value={`${doc.client} · ${doc.project}`} />
              <Field label="Counterparty" value={doc.counterparty} />
              <Field label="Effective date" value={fmtDate(doc.effectiveDate)} />
              <Field label="Expiration date" value={fmtDate(doc.expirationDate)} />
              <Field
                label="ZS signature"
                value={
                  doc.zsSignature
                    ? `${doc.zsSignature.name} · ${fmtDate(doc.zsSignature.date)}`
                    : "Missing"
                }
              />
              <Field
                label="Client signature"
                value={
                  doc.clientSignature
                    ? `${doc.clientSignature.name} · ${fmtDate(doc.clientSignature.date)}`
                    : "Missing"
                }
              />
              <Field label="Verified by" value={doc.verification?.by ?? "Not verified"} />
            </dl>
          </SectionCard>

          <SectionCard title="Confirm handoff" description="Requires a verified signed document.">
            {alreadyHandedOff ? (
              <div className="space-y-3">
                <Pill tone="success">Handoff {doc.handoff?.id} completed</Pill>
                <p className="text-[13px] text-muted-foreground">
                  Transferred by {doc.handoff?.by} on {fmtDate(doc.handoff?.at)}
                  {doc.handoff?.assignee ? ` · assigned to ${doc.handoff.assignee}` : ""}.
                </p>
                <Link to="/data-office/inbox" search={{ queue: "all" }}>
                  <Button size="sm" variant="outline" className="w-full">
                    Open Data Office inbox
                  </Button>
                </Link>
              </div>
            ) : !allowed ? (
              <div className="space-y-2">
                <p className="text-[13px] text-muted-foreground">
                  Handoff is only available to the owning Legal or HR maker once verification is
                  complete.
                </p>
                <Pill tone="warning">Current status: {doc.status}</Pill>
              </div>
            ) : (
              <div className="space-y-4">
                {missingFields.length > 0 && (
                  <div className="rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-[12px] text-warning">
                    <p className="font-medium">Complete these mandatory fields before handoff:</p>
                    <p className="mt-1">{missingFields.join(" · ")}</p>
                    <Link
                      to="/documents/$docId"
                      params={{ docId: doc.id }}
                      className="mt-2 inline-block font-medium underline"
                    >
                      Open document metadata
                    </Link>
                  </div>
                )}
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Assign Data Office owner (optional)
                  </p>
                  <Select value={assignee} onValueChange={setAssignee}>
                    <SelectTrigger className="mt-1 h-9">
                      <SelectValue placeholder="Auto-assign from inbox" />
                    </SelectTrigger>
                    <SelectContent>
                      {dataOffice.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Textarea
                  rows={3}
                  placeholder="Handoff notes for the Data Office"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <label className="flex items-start gap-2 text-[12.5px] text-foreground">
                  <Checkbox checked={ack} onCheckedChange={(v) => setAck(!!v)} className="mt-0.5" />
                  <span>
                    I confirm this package is complete and understand the document becomes read-only
                    for my function after handoff.
                  </span>
                </label>
                <Button
                  size="sm"
                  className="w-full"
                  disabled={!ack || !canSubmit || processing}
                  onClick={() => void submit()}
                >
                  {processing ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Transferring...
                    </>
                  ) : (
                    <>
                      <Lock className="size-4" /> Hand off to Data Office
                    </>
                  )}
                </Button>
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
