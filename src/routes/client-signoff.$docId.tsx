import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useHarv, newVersion } from "@/lib/harvai/store";
import { PageHeader, SectionCard, Field, EmptyState } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  hasProjectCode,
  waitForProcessing,
} from "@/lib/harvai/logic";
import { docxAttachment } from "@/lib/harvai/export";
import { CheckCircle2, FileCheck2, Loader2, Lock, Mail, Send, Upload } from "lucide-react";

export const Route = createFileRoute("/client-signoff/$docId")({
  head: ({ params }) => ({
    meta: [
      { title: `Client Sign-off — ${params.docId} · HarvAI` },
      {
        name: "description",
        content:
          "Send the ZS-signed document for external client sign-off, track sent status and record the returned signed copy.",
      },
      { property: "og:title", content: "HarvAI Client Sign-off" },
      {
        property: "og:description",
        content:
          "Locked external sign-off tracking with recipient history and signed-document capture.",
      },
    ],
  }),
  component: ClientSignoff,
});

function ClientSignoff() {
  const { docId } = Route.useParams();
  const { getDoc, updateDoc, transition, role, currentUser, notify } = useHarv();
  const navigate = useNavigate();
  const doc = getDoc(docId);
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [ack, setAck] = useState(false);
  const [receivedDate, setReceivedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [signerName, setSignerName] = useState("");
  const [confirm, setConfirm] = useState<null | "send" | "record" | "decline">(null);
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [attach, setAttach] = useState(true);
  const [projectCode, setProjectCode] = useState("");
  const [signedFile, setSignedFile] = useState<File | null>(null);
  const [signedContent, setSignedContent] = useState("");
  const [signedEncoding, setSignedEncoding] = useState<"text" | "base64">("base64");

  if (!doc)
    return (
      <div className="p-6">
        <EmptyState title="Document not found" />
      </div>
    );

  const party = externalPartyLabel(doc);
  const tpa = party === "Vendor";
  const canSend = can(role, "submitClient", doc);
  const canRecord = can(role, "uploadSigned", doc);
  const allowed = canSend || canRecord;
  const missingProjectCode = !hasProjectCode(doc);
  const sentStatuses = [
    "Submitted for Client Sign-off",
    "Awaiting Client-Signed Copy",
    "Client-Signed Copy Uploaded",
    "Client Sign-off Review",
    "Client Sign-off Verified",
  ];
  const sent = sentStatuses.includes(doc.status);
  const received = !!doc.clientCopy;
  const defaultSubject = `${doc.client} — ${doc.title} (${doc.id}) for signature`;
  const ownerRole = role === "Legal Counsel" || role === "HR User";
  const defaultBody = `Dear ${doc.clientSignatory || party},\n\nPlease find attached the ZS-signed ${doc.docType} for ${doc.project}. Kindly review and return a countersigned copy.\n\nRegards,\n${currentUser.name}`;

  const saveProjectCode = () => {
    const value = projectCode.trim();
    if (!value) {
      toast.error("Enter a project code before continuing");
      return;
    }
    updateDoc(doc.id, { projectCode: value });
    toast.success("Project code saved", { description: "External sign-off is now available." });
  };

  const send = async () => {
    const recipients = to
      .split(/[,;]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const valid =
      recipients.length > 0 && recipients.every((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    if (!valid) {
      toast.error("Enter a valid recipient email address");
      return;
    }
    if (!ack) {
      toast.error("Confirm the document is final and locked");
      return;
    }
    const finalSubject = subject || defaultSubject;
    const finalBody = body || defaultBody;
    setSending(true);
    let attachment: Awaited<ReturnType<typeof docxAttachment>> | undefined;
    const deliveryNote = "Dispatch package generated with recipient and attachment evidence.";
    try {
      if (attach) attachment = await docxAttachment(doc);
      await waitForProcessing();
    } catch (e) {
      toast.error("Could not prepare the attachment", { description: (e as Error).message });
      setSending(false);
      return;
    }

    transition(doc.id, "Awaiting Client-Signed Copy", {
      action: `Sent for ${party.toLowerCase()} sign-off`,
      comment: `Sent to ${to}${cc ? ` (cc ${cc})` : ""} — ${finalSubject}. ${deliveryNote}`,
      patch: {
        locked: true,
        externalDispatch: {
          to: recipients,
          cc: cc
            .split(/[,;]/)
            .map((value) => value.trim())
            .filter(Boolean),
          subject: finalSubject,
          body: finalBody,
          sentAt: new Date().toISOString(),
          sentBy: currentUser.name,
          attachment,
        },
      },
    });
    notify({
      title: `Awaiting ${party.toLowerCase()} signature`,
      body: `${doc.id} sent to ${to}`,
      roles: ["Legal Counsel", "HR User", "General User"],
      link: `/client-signoff/${doc.id}`,
      tone: "warning",
    });
    toast.success(`${party} sign-off package sent`, {
      description: `${recipients.length} recipient${recipients.length === 1 ? "" : "s"} · ${attachment?.fileName ?? "No attachment"}`,
    });
    setSending(false);
    setConfirm(null);
  };

  const record = async () => {
    if (!signedFile || !signerName.trim()) {
      toast.error(`Select the returned ${party.toLowerCase()}-signed file and record the signer`);
      return;
    }
    setSending(true);
    await waitForProcessing();
    transition(doc.id, "Client-Signed Copy Uploaded", {
      action: `${party}-signed copy uploaded`,
      comment: `Signed by ${signerName} on ${fmtDate(receivedDate)} — ${signedFile.name}`,
      version: newVersion(
        doc.version,
        `${party} Signed`,
        signerName,
        "Client-Signed Copy Uploaded",
        { signature: `${party} signature recorded from ${signedFile.name}` },
      ),
      patch: {
        locked: true,
        clientSignature: {
          name: signerName,
          title: `Authorized ${party.toLowerCase()} signatory`,
          date: receivedDate,
          method: "external",
        },
        clientCopy: {
          fileName: signedFile.name,
          format: signedFile.name.toLowerCase().endsWith(".docx") ? "DOCX" : "PDF",
          receivedOn: receivedDate,
          uploadedBy: currentUser.name,
          content: signedContent || undefined,
          contentEncoding: signedEncoding,
          mimeType: signedFile.type || "application/octet-stream",
          size: signedFile.size,
          version: doc.version,
        },
      },
    });
    notify({
      title: "Verification required",
      body: `${doc.id} returned signed by ${signerName}.`,
      roles: tpa
        ? ["Data Office User", "Data Office Reviewer"]
        : ["Legal Counsel", "Legal Reviewer", "HR Reviewer"],
      link: `/verify/${doc.id}`,
      tone: "success",
    });
    toast.success(`${party}-signed copy recorded`, { description: "Ready for verification." });
    setSending(false);
    setConfirm(null);
    navigate({ to: "/verify/$docId", params: { docId: doc.id } });
  };

  return (
    <div className="pb-12">
      <PageHeader
        title={`${party} sign-off`}
        description={`${doc.title} · ${doc.id} · v${doc.version}`}
        meta={
          <>
            <StatusBadge status={doc.status} />
            <Pill tone="navy">
              <Lock className="size-3" /> Locked after dispatch
            </Pill>
            <Pill tone="muted">{doc.client}</Pill>
            {received && <Pill tone="teal">Received {fmtDate(doc.clientCopy!.receivedOn)}</Pill>}
          </>
        }
        actions={
          allowed && (
            <>
              {canRecord && (
                <Button size="sm" onClick={() => setConfirm("record")}>
                  <Upload className="size-4" /> Record signed copy
                </Button>
              )}
              {canSend && (
                <Button size="sm" onClick={() => setConfirm("send")}>
                  <Send className="size-4" /> Send for client sign-off
                </Button>
              )}
            </>
          )
        }
      />

      {!allowed && (
        <div className="mx-6 mt-4 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-[13px] text-warning">
          {missingProjectCode ? (
            <div className="flex flex-wrap items-center gap-3">
              <span>Project code is required before client or vendor sign-off.</span>
              {ownerRole && (
                <div className="flex items-center gap-2">
                  <Input
                    value={projectCode}
                    onChange={(e) => setProjectCode(e.target.value)}
                    placeholder="Enter project code"
                    className="h-8 w-44 bg-background text-[12px]"
                  />
                  <Button size="sm" variant="outline" onClick={saveProjectCode}>
                    Save code
                  </Button>
                </div>
              )}
            </div>
          ) : ownerRole ? (
            `External sign-off opens once the document is ZS signed. Current status: ${doc.status}.`
          ) : (
            "Only the owning function (Legal Counsel or HR User) can run external client sign-off."
          )}
        </div>
      )}

      <div className="grid gap-6 px-6 py-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <SectionCard
            title="Dispatch package"
            description="Recipients, message and the locked ZS-signed attachment."
          >
            <div className="grid gap-3">
              <div>
                <Label className="text-[11.5px]">To ({party.toLowerCase()} signatory email)</Label>
                <Input
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  placeholder="signatory@client.com"
                  disabled={!canSend}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-[11.5px]">CC</Label>
                <Input
                  value={cc}
                  onChange={(e) => setCc(e.target.value)}
                  placeholder="engagement.lead@zs.com"
                  disabled={!canSend}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-[11.5px]">Subject</Label>
                <Input
                  value={subject || defaultSubject}
                  onChange={(e) => setSubject(e.target.value)}
                  disabled={!canSend}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-[11.5px]">Message</Label>
                <Textarea
                  value={body || defaultBody}
                  onChange={(e) => setBody(e.target.value)}
                  disabled={!canSend}
                  className="mt-1 min-h-32"
                />
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/60 px-3 py-2">
                <Mail className="size-4 text-muted-foreground" />
                <span className="text-[12.5px]">
                  {doc.id}_v{doc.version}_ZS-signed.docx
                </span>
                <Pill tone="success">Locked attachment</Pill>
              </div>
              {canSend && (
                <label className="flex items-start gap-2 text-[12px]">
                  <Checkbox checked={attach} onCheckedChange={(v) => setAttach(!!v)} />
                  <span>Attach the generated Word document to the email.</span>
                </label>
              )}
              {canSend && (
                <label className="flex items-start gap-2 text-[12px]">
                  <Checkbox
                    checked={ack}
                    onCheckedChange={(v) => setAck(!!v)}
                    disabled={!canSend}
                  />
                  <span>
                    I confirm this is the final ZS-signed document and understand it will be locked
                    against further edits.
                  </span>
                </label>
              )}
            </div>
          </SectionCard>

          {(canRecord || received) && (
            <SectionCard
              title="Record returned signed copy"
              description="Capture the client-executed document for verification."
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label className="text-[11.5px]">
                    Returned {party.toLowerCase()}-signed file
                  </Label>
                  <Input
                    type="file"
                    accept=".pdf,.docx,.txt"
                    className="mt-1"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      if (file && file.size > 3 * 1024 * 1024) {
                        toast.error("Signed copy must be 3 MB or smaller for this workspace");
                        e.currentTarget.value = "";
                        setSignedFile(null);
                        setSignedContent("");
                        return;
                      }
                      setSignedFile(file);
                      setSignedContent("");
                      if (!file) return;
                      if (file.type === "text/plain") {
                        setSignedEncoding("text");
                        void file.text().then(setSignedContent);
                      } else {
                        setSignedEncoding("base64");
                        const reader = new FileReader();
                        reader.onload = () =>
                          setSignedContent(String(reader.result ?? "").split(",")[1] ?? "");
                        reader.readAsDataURL(file);
                      }
                    }}
                    disabled={!canRecord}
                  />
                  {signedFile && (
                    <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-success">
                      <FileCheck2 className="size-3.5" /> {signedFile.name} ·{" "}
                      {(signedFile.size / 1024).toFixed(1)} KB ready to upload
                    </p>
                  )}
                </div>
                <div>
                  <Label className="text-[11.5px]">{party} signer</Label>
                  <Input
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder={doc.clientSignatory}
                    disabled={!canRecord}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-[11.5px]">Date received</Label>
                  <Input
                    type="date"
                    value={receivedDate}
                    onChange={(e) => setReceivedDate(e.target.value)}
                    disabled={!canRecord}
                    className="mt-1"
                  />
                </div>
              </div>
            </SectionCard>
          )}
        </div>

        <div className="space-y-6">
          <SectionCard title="Sign-off status">
            <ol className="space-y-3">
              {[
                {
                  label: "ZS signed",
                  done: true,
                  detail: doc.zsSignature
                    ? `${doc.zsSignature.name} · ${fmtDate(doc.zsSignature.date)}`
                    : "Completed",
                },
                {
                  label: "Sent to client",
                  done: sent,
                  detail: sent ? `Dispatched to ${doc.clientSignatory}` : "Not yet sent",
                },
                {
                  label: `${party} signed copy received`,
                  done: received,
                  detail: doc.clientCopy
                    ? `${doc.clientCopy.fileName} · ${fmtDate(doc.clientCopy.receivedOn)}`
                    : `Awaiting ${party.toLowerCase()}`,
                },
              ].map((s) => (
                <li key={s.label} className="flex gap-3">
                  <span
                    className={`mt-1 size-2.5 shrink-0 rounded-full ${s.done ? "bg-success" : "bg-border"}`}
                  />
                  <div>
                    <p className="text-[12.5px] font-medium">{s.label}</p>
                    <p className="text-[11.5px] text-muted-foreground">{s.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </SectionCard>

          <SectionCard title="Engagement details">
            <dl className="grid gap-3.5">
              <Field label="Client" value={doc.client} />
              <Field label="Project" value={`${doc.project} · ${doc.projectCode}`} />
              <Field label={`${party} signatory`} value={doc.clientSignatory} />
              <Field label="Counterparty" value={doc.counterparty} />
              <Field label="Effective date" value={fmtDate(doc.effectiveDate)} />
            </dl>
          </SectionCard>

          {doc.externalDispatch && (
            <SectionCard title="Dispatch evidence">
              <div className="flex items-start gap-2 text-success">
                <CheckCircle2 className="mt-0.5 size-4" />
                <p className="text-[12.5px]">
                  Package sent by {doc.externalDispatch.sentBy} on{" "}
                  {fmtDate(doc.externalDispatch.sentAt)}.
                </p>
              </div>
              <dl className="mt-3 grid gap-3">
                <Field label="Recipients" value={doc.externalDispatch.to.join(", ")} />
                <Field label="Subject" value={doc.externalDispatch.subject} />
                <Field
                  label="Attachment"
                  value={doc.externalDispatch.attachment?.fileName ?? "No attachment"}
                />
              </dl>
            </SectionCard>
          )}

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
              {confirm === "send"
                ? `Send for ${party.toLowerCase()} sign-off`
                : confirm === "record"
                  ? `Record ${party.toLowerCase()}-signed copy`
                  : `Record ${party.toLowerCase()} decline`}
            </DialogTitle>
            <DialogDescription>
              {confirm === "send"
                ? "The document will be locked and no further internal edits are permitted without a new version."
                : confirm === "record"
                  ? "The signed copy will be stored and routed to verification before handoff."
                  : "A comment is mandatory. The document returns to the owning function for remediation."}
            </DialogDescription>
          </DialogHeader>
          {confirm === "decline" && (
            <Textarea
              placeholder="Reason provided by the client (mandatory)"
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
              disabled={sending}
              onClick={() => {
                if (confirm === "send") return void send();
                if (confirm === "record") return void record();
                if (!reason.trim()) {
                  toast.error("A comment is mandatory");
                  return;
                }
                transition(doc.id, "Returned for Changes", {
                  action: "Client declined to sign",
                  comment: reason,
                });
                toast.message("Client decline recorded");
                setConfirm(null);
              }}
            >
              {sending && <Loader2 className="size-4 animate-spin" />} Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
