import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, SectionCard, Field, EmptyState } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  can,
  externalPartyLabel,
  fmtDate,
  isTPA,
  publicationRouteOf,
  waitForProcessing,
} from "@/lib/harvai/logic";
import { AlertTriangle, BadgeCheck, FileWarning, Loader2, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/verify/$docId")({
  head: ({ params }) => ({
    meta: [
      { title: `Signed-document Verification — ${params.docId} · HarvAI` },
      {
        name: "description",
        content:
          "Side-by-side comparison of the sent ZS-signed document and the returned signed copy, with a governed verification checklist.",
      },
      { property: "og:title", content: "HarvAI Signed-document Verification" },
      {
        property: "og:description",
        content:
          "Confirm the returned signed document matches the approved and dispatched version before handoff.",
      },
    ],
  }),
  component: VerifyScreen,
});

const CHECKS = [
  { id: "content", label: "Document content matches the version sent to the client" },
  { id: "signature", label: "Client signature block is complete, dated and legible" },
  { id: "zs", label: "ZS signature is present and unaltered" },
  { id: "pages", label: "All pages, schedules and annexures are present" },
  { id: "meta", label: "Parties, effective date and commercial terms are unchanged" },
];

function VerifyScreen() {
  const { docId } = Route.useParams();
  const { getDoc, transition, role, currentUser, notify } = useHarv();
  const navigate = useNavigate();
  const doc = getDoc(docId);
  const [checked, setChecked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState<null | "verify" | "discrepancy">(null);
  const [reason, setReason] = useState("");
  const [processing, setProcessing] = useState(false);

  if (!doc)
    return (
      <div className="p-6">
        <EmptyState title="Document not found" />
      </div>
    );
  const allowed = can(role, "verify", doc);
  const party = externalPartyLabel(doc);
  const sourceText = doc.sections
    .map((section) => `${section.heading} ${section.body}`)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  const mismatches = [
    !doc.clientCopy && `${party} signed copy is not recorded`,
    doc.clientCopy && !doc.clientSignature && `${party} signature details are missing`,
    doc.clientCopy &&
      doc.clientSignature &&
      !doc.clientSignature.name.trim() &&
      `${party} signer name is blank`,
    doc.clientCopy?.contentEncoding === "text" &&
      doc.clientCopy.content &&
      doc.clientCopy.content.replace(/\s+/g, " ").trim() !== sourceText &&
      "Returned text differs from the approved document text",
  ].filter((value): value is string => Boolean(value));
  const allChecked = CHECKS.every((c) => checked.includes(c.id));

  const toggle = (id: string) =>
    setChecked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const verify = async () => {
    setProcessing(true);
    await waitForProcessing();
    const tpa = isTPA(doc);
    const direct = publicationRouteOf(doc) === "Direct";
    transition(doc.id, tpa ? "Pending Data Office Approval" : "Client Sign-off Verified", {
      action: tpa
        ? "Signed document verified and queued for canonical review"
        : "Signed document verified",
      comment: note || "All verification checks passed.",
      patch: {
        verification: {
          outcome: "Okay" as const,
          by: currentUser.name,
          at: new Date().toISOString(),
          notes: note || "All verification checks passed.",
        },
      },
    });
    notify({
      title: tpa
        ? "Canonical review required"
        : direct
          ? "Ready for publication"
          : "Ready for Data Office handoff",
      body: `${doc.id} verified by ${currentUser.name}.`,
      roles: tpa
        ? ["Data Office Reviewer"]
        : !direct
          ? ["Data Office User", "Data Office Reviewer"]
          : [doc.fn === "Legal" ? "Legal Counsel" : "HR User"],
      link: tpa ? "/data-office/canonical" : direct ? `/publish/${doc.id}` : `/handoff/${doc.id}`,
      tone: "success",
    });
    toast.success("Document verified", {
      description: tpa
        ? "The verified record is now awaiting canonical review."
        : direct
          ? "Publication is now enabled."
          : "Handoff to Data Office is now enabled.",
    });
    setConfirm(null);
    if (tpa) navigate({ to: "/data-office/canonical" });
    else if (direct) navigate({ to: "/publish/$docId", params: { docId: doc.id } });
    else navigate({ to: "/handoff/$docId", params: { docId: doc.id } });
  };

  const flag = async () => {
    if (!reason.trim()) {
      toast.error("Describe the discrepancy");
      return;
    }
    setProcessing(true);
    await waitForProcessing();
    transition(doc.id, "Escalated", { action: "Verification discrepancy raised", comment: reason });
    toast.message("Discrepancy raised", { description: "Handoff is blocked until resolved." });
    setProcessing(false);
    setConfirm(null);
  };

  return (
    <div className="pb-12">
      <PageHeader
        title="Signed-document verification"
        description={`${doc.title} · ${doc.id} · v${doc.version}`}
        meta={
          <>
            <StatusBadge status={doc.status} />
            <Pill tone="muted">
              Sent v{doc.version} · Returned {party.toLowerCase()} copy{" "}
              {doc.clientCopy?.fileName ?? "pending"}
            </Pill>
            {doc.verification && <Pill tone="success">Verified by {doc.verification.by}</Pill>}
          </>
        }
        actions={
          allowed && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="text-danger"
                onClick={() => setConfirm("discrepancy")}
              >
                <FileWarning className="size-4" /> Raise discrepancy
              </Button>
              <Button size="sm" disabled={!allChecked} onClick={() => setConfirm("verify")}>
                <BadgeCheck className="size-4" /> Mark as verified
              </Button>
            </>
          )
        }
      />

      {!allowed && (
        <div className="mx-6 mt-4 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-[13px] text-warning">
          Verification is available once a {party.toLowerCase()}-signed copy has been recorded, and
          is limited to the owning function and compliance roles.
        </div>
      )}

      <div className="grid gap-6 px-6 py-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <SectionCard
          title="Side-by-side comparison"
          description={`Left: version sent to ${party.toLowerCase()}. Right: returned signed copy.`}
        >
          <div className="grid gap-4 lg:grid-cols-2">
            {[
              { label: `Sent — v${doc.version} ZS-signed`, signed: false },
              {
                label: `Returned — ${doc.clientCopy?.fileName ?? "awaiting client copy"}`,
                signed: true,
              },
            ].map((pane) => (
              <div key={pane.label}>
                <p className="mb-2 flex items-center gap-1.5 text-[11.5px] font-medium uppercase tracking-wide text-muted-foreground">
                  {pane.label}
                </p>
                <article className="doc-page h-[560px] overflow-y-auto rounded-sm px-6 py-6">
                  <h3 className="mb-6 text-center font-sans text-[13px] font-semibold uppercase tracking-wide">
                    {doc.title}
                  </h3>
                  {doc.sections.map((s) => (
                    <div key={s.id} className="mb-4">
                      <h4 className="font-sans text-[12px] font-semibold">{s.heading}</h4>
                      <p className="mt-1 font-serif text-[12px] leading-6">{s.body}</p>
                    </div>
                  ))}
                  <div className="mt-8 border-t border-dashed border-border pt-6">
                    <p className="font-serif text-lg italic">{doc.zsSignature?.name ?? "—"}</p>
                    <p className="text-[11px] text-muted-foreground">
                      ZS Associates · {doc.zsSignature ? fmtDate(doc.zsSignature.date) : "—"}
                    </p>
                    {pane.signed && (
                      <>
                        <p className="mt-5 font-serif text-lg italic">
                          {doc.clientSignature?.name ?? doc.clientSignatory}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {doc.client} ·{" "}
                          {doc.clientCopy ? fmtDate(doc.clientCopy.receivedOn) : "pending"}
                        </p>
                      </>
                    )}
                  </div>
                </article>
              </div>
            ))}
          </div>
        </SectionCard>

        <div className="space-y-6">
          <SectionCard
            title="AI mismatch analysis"
            description="The agent compares the returned-copy evidence with the sent ZS-signed record."
          >
            <div
              className={`rounded-lg border px-3 py-3 text-[12px] ${mismatches.length ? "border-warning/30 bg-warning-soft text-warning" : "border-success/25 bg-success-soft text-success"}`}
            >
              {mismatches.length ? (
                <ul className="list-disc space-y-1 pl-4">
                  {mismatches.map((mismatch) => (
                    <li key={mismatch}>{mismatch}</li>
                  ))}
                </ul>
              ) : (
                <p>No mismatches found in the stored copy, signature and document metadata.</p>
              )}
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Verification uses the stored returned-file payload, signer details and document
              metadata. Text files also receive a content-level comparison.
            </p>
          </SectionCard>

          <SectionCard
            title="Verification checklist"
            description="All checks are mandatory before handoff."
          >
            <div className="space-y-3">
              {CHECKS.map((c) => (
                <label key={c.id} className="flex items-start gap-2.5 text-[12.5px]">
                  <Checkbox
                    checked={checked.includes(c.id)}
                    onCheckedChange={() => toggle(c.id)}
                    disabled={!allowed}
                  />
                  <span>{c.label}</span>
                </label>
              ))}
            </div>
            <Textarea
              placeholder="Verification notes (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={!allowed}
              className="mt-4 min-h-20 text-[12.5px]"
            />
            <div
              className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-[12px] ${allChecked ? "border-success/25 bg-success-soft text-success" : "border-warning/30 bg-warning-soft text-warning"}`}
            >
              {allChecked ? (
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />
              ) : (
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              )}
              <p>
                {allChecked
                  ? "All checks complete — verification can be recorded."
                  : "Handoff to Data Office is blocked until every check is confirmed."}
              </p>
            </div>
          </SectionCard>

          <SectionCard title="Signature evidence">
            <dl className="grid gap-3.5">
              <Field
                label="ZS signatory"
                value={doc.zsSignature ? `${doc.zsSignature.name} · ${doc.zsSignature.title}` : "—"}
              />
              <Field
                label="ZS signing date"
                value={doc.zsSignature ? fmtDate(doc.zsSignature.date) : "—"}
              />
              <Field
                label={`${party} signer`}
                value={doc.clientSignature?.name ?? doc.clientSignatory}
              />
              <Field
                label="Received"
                value={doc.clientCopy ? fmtDate(doc.clientCopy.receivedOn) : "Awaiting"}
              />
              <Field label="Signed file" value={doc.clientCopy?.fileName ?? "—"} />
            </dl>
          </SectionCard>

          <Link to="/documents/$docId" params={{ docId: doc.id }}>
            <Button variant="outline" size="sm" className="w-full">
              Open full document record
            </Button>
          </Link>
        </div>
      </div>

      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirm === "verify" ? "Confirm verification" : "Raise a discrepancy"}
            </DialogTitle>
            <DialogDescription>
              {confirm === "verify"
                ? "Verification is recorded against your name and cannot be undone. The document becomes eligible for Data Office handoff."
                : "The document is escalated and handoff remains blocked until the discrepancy is resolved."}
            </DialogDescription>
          </DialogHeader>
          {confirm === "discrepancy" && (
            <Textarea
              placeholder="Describe the discrepancy (mandatory)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="min-h-24"
            />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              disabled={processing}
              onClick={() => void (confirm === "verify" ? verify() : flag())}
            >
              {processing && <Loader2 className="size-4 animate-spin" />}{" "}
              {processing ? "Processing..." : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
