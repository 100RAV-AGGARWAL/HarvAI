import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useHarv, newVersion } from "@/lib/harvai/store";
import { PageHeader, SectionCard, Field, EmptyState } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { can, fmtDate, isTPA, waitForProcessing } from "@/lib/harvai/logic";
import { Lock, PenTool, RotateCcw, ShieldCheck, XCircle } from "lucide-react";

export const Route = createFileRoute("/sign/$docId")({
  head: ({ params }) => ({
    meta: [
      { title: `ZS Digital Sign-off — ${params.docId} · HarvAI` },
      {
        name: "description",
        content:
          "Authorized ZS signatory screen: review approval evidence, apply a digital signature, decline or return for correction.",
      },
      { property: "og:title", content: "HarvAI ZS Digital Signing" },
      {
        property: "og:description",
        content:
          "Only internally approved documents can be signed, and only by an authorized ZS signatory.",
      },
    ],
  }),
  component: SignScreen,
});

function SignaturePad({ onChange }: { onChange: (drawn: boolean) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  return (
    <div>
      <canvas
        ref={ref}
        width={520}
        height={150}
        className="w-full cursor-crosshair rounded-lg border border-dashed border-input bg-card"
        onPointerDown={(e) => {
          drawing.current = true;
          const ctx = ref.current!.getContext("2d")!;
          const { x, y } = pos(e);
          ctx.beginPath();
          ctx.moveTo(x, y);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const ctx = ref.current!.getContext("2d")!;
          const { x, y } = pos(e);
          ctx.strokeStyle = "#1b2a4a";
          ctx.lineWidth = 2;
          ctx.lineCap = "round";
          ctx.lineTo(x, y);
          ctx.stroke();
          onChange(true);
        }}
        onPointerUp={() => (drawing.current = false)}
        onPointerLeave={() => (drawing.current = false)}
      />
      <Button
        variant="ghost"
        size="sm"
        className="mt-1.5 h-7 text-[11.5px]"
        onClick={() => {
          const c = ref.current!;
          c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
          onChange(false);
        }}
      >
        <RotateCcw className="size-3.5" /> Clear
      </Button>
    </div>
  );
}

function SignScreen() {
  const { docId } = Route.useParams();
  const { getDoc, transition, role, currentUser, userName, notify } = useHarv();
  const navigate = useNavigate();
  const doc = getDoc(docId);
  const [name, setName] = useState(currentUser.name);
  const [title, setTitle] = useState(currentUser.title);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<"typed" | "drawn" | "saved">("typed");
  const [drawn, setDrawn] = useState(false);
  const [confirm, setConfirm] = useState<null | "sign" | "decline" | "return">(null);
  const [reason, setReason] = useState("");
  const [processing, setProcessing] = useState(false);

  if (!doc)
    return (
      <div className="p-6">
        <EmptyState title="Document not found" />
      </div>
    );
  const allowed = can(role, "sign", doc, currentUser.id);
  const tpa = isTPA(doc);

  const sign = async () => {
    setProcessing(true);
    await waitForProcessing();
    transition(doc.id, "ZS Signed", {
      action: "ZS signature applied",
      comment: note,
      version: newVersion(doc.version, "ZS Signed", name, "ZS Signed", {
        signature: `ZS signature applied by ${name}`,
      }),
      patch: { zsSignature: { name, title, date, comment: note, method }, locked: false },
    });
    notify({
      title: "Document signed",
      body: `${doc.id} — ${doc.title} has been signed by ${name} and is ready for ${tpa ? "Data Office handoff" : "client sign-off"}.`,
      roles: [doc.fn === "Legal" ? "Legal Counsel" : "HR User"],
      link: tpa ? `/handoff/${doc.id}` : `/client-signoff/${doc.id}`,
      tone: "success",
    });
    toast.success("ZS sign-off complete", {
      description: "A locked ZS-signed version was generated.",
    });
    setProcessing(false);
    setConfirm(null);
    navigate({ to: "/documents/$docId", params: { docId: doc.id } });
  };

  const decline = (kind: "decline" | "return") => {
    if (!reason.trim()) {
      toast.error("A comment is mandatory");
      return;
    }
    transition(doc.id, kind === "decline" ? "Rejected" : "Returned for Changes", {
      action: kind === "decline" ? "Signature declined" : "Returned for correction by signatory",
      comment: reason,
    });
    toast.message(kind === "decline" ? "Declined to sign" : "Returned for correction");
    setConfirm(null);
    navigate({ to: "/documents", search: { queue: "pending-zs" } });
  };

  return (
    <div className="pb-12">
      <PageHeader
        title="ZS digital sign-off"
        description={`${doc.title} · ${doc.id} · v${doc.version}`}
        meta={
          <>
            <StatusBadge status={doc.status} />
            <Pill tone="navy">
              <Lock className="size-3" /> Document is read-only while signing
            </Pill>
            <Pill tone="muted">Approved by {userName(doc.reviewerId)}</Pill>
          </>
        }
        actions={
          allowed && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="text-danger"
                onClick={() => setConfirm("decline")}
              >
                <XCircle className="size-4" /> Decline to sign
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-returned"
                onClick={() => setConfirm("return")}
              >
                <RotateCcw className="size-4" /> Return for correction
              </Button>
              <Button size="sm" disabled={processing} onClick={() => setConfirm("sign")}>
                <PenTool className="size-4" /> {processing ? "Signing..." : "Sign document"}
              </Button>
            </>
          )
        }
      />

      {!allowed && (
        <div className="mx-6 mt-4 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-[13px] text-warning">
          Only an authorized ZS signatory can sign, and only once the document is internally
          approved. Switch to James Wilson (Authorized ZS Signatory) from the profile menu to run
          this step.
        </div>
      )}

      <div className="grid gap-6 px-6 py-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <SectionCard
          title="Final internally approved document"
          description="Content cannot be changed during signing."
        >
          <article className="doc-page mx-auto max-w-3xl rounded-sm px-10 py-10">
            <h2 className="mb-8 text-center font-sans text-base font-semibold uppercase tracking-wide">
              {doc.title}
            </h2>
            {doc.sections.map((s) => (
              <div key={s.id} className="mb-5">
                <h3 className="font-sans text-[13px] font-semibold">{s.heading}</h3>
                <p className="mt-1 font-serif text-[13.5px] leading-7">{s.body}</p>
              </div>
            ))}
            <div className="mt-10 grid grid-cols-2 gap-8 border-t border-dashed border-border pt-8">
              <div>
                <p className="font-sans text-[11px] uppercase tracking-wide text-muted-foreground">
                  For ZS Associates, Inc.
                </p>
                <div className="mt-6 flex h-12 items-end border-b border-dashed border-muted-foreground/50">
                  {method === "typed" && (
                    <span className="pb-1 font-serif text-xl italic">{name}</span>
                  )}
                  {method === "saved" && (
                    <span className="pb-1 font-serif text-xl italic">{currentUser.name}</span>
                  )}
                  {method === "drawn" && drawn && (
                    <span className="pb-1 text-[11px] text-teal">Drawn signature captured</span>
                  )}
                </div>
                <p className="mt-1.5 text-[11.5px] text-muted-foreground">
                  {title} · {fmtDate(date)}
                </p>
              </div>
              <div>
                <p className="font-sans text-[11px] uppercase tracking-wide text-muted-foreground">
                  For {doc.client}
                </p>
                <div className="mt-6 h-12 border-b border-dashed border-muted-foreground/50" />
                <p className="mt-1.5 text-[11.5px] text-muted-foreground">
                  {doc.clientSignatory || "Client signatory"} — pending external sign-off
                </p>
              </div>
            </div>
          </article>
        </SectionCard>

        <div className="space-y-6">
          <SectionCard title="Approval evidence">
            <dl className="grid gap-3.5">
              <Field label="Internal approval" value={`Approved by ${userName(doc.reviewerId)}`} />
              <Field label="Approved version" value={`v${doc.version}`} />
              <Field label="Maker" value={userName(doc.ownerId)} />
              <Field label="Assigned signatory" value={userName(doc.zsSignatoryId)} />
              <Field label="Client" value={`${doc.client} · ${doc.project}`} />
              <Field label="Risk" value={doc.risk} />
            </dl>
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-success/25 bg-success-soft px-3 py-2 text-[12px] text-success">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" />
              <p>
                Internal review complete. Signature will generate a locked ZS-signed version and
                preserve the pre-signature approved version.
              </p>
            </div>
          </SectionCard>

          <SectionCard title="Signature">
            <Tabs value={method} onValueChange={(v) => setMethod(v as typeof method)}>
              <TabsList className="w-full">
                <TabsTrigger value="typed" className="flex-1 text-[11.5px]">
                  Type
                </TabsTrigger>
                <TabsTrigger value="drawn" className="flex-1 text-[11.5px]">
                  Draw
                </TabsTrigger>
                <TabsTrigger value="saved" className="flex-1 text-[11.5px]">
                  Saved
                </TabsTrigger>
              </TabsList>
              <TabsContent value="typed" className="mt-3">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="font-serif text-lg italic"
                  disabled={!allowed}
                />
              </TabsContent>
              <TabsContent value="drawn" className="mt-3">
                <SignaturePad onChange={setDrawn} />
              </TabsContent>
              <TabsContent value="saved" className="mt-3">
                <div className="flex h-24 items-center justify-center rounded-lg border border-input bg-muted font-serif text-2xl italic">
                  {currentUser.name}
                </div>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  Saved signature on file for {currentUser.name}.
                </p>
              </TabsContent>
            </Tabs>

            <div className="mt-4 grid gap-3">
              <div>
                <Label className="text-[11.5px]">Signatory name</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!allowed}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-[11.5px]">Job title</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={!allowed}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-[11.5px]">Signing date</Label>
                <Input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  disabled={!allowed}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-[11.5px]">Signing comments (optional)</Label>
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  disabled={!allowed}
                  className="mt-1 min-h-20"
                />
              </div>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">
              A signatory cannot sign before internal approval, cannot change the document while
              signing, and cannot sign on behalf of another user without an assigned permission.
            </p>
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
              {confirm === "sign"
                ? "Confirm ZS digital sign-off"
                : confirm === "decline"
                  ? "Decline to sign"
                  : "Return for correction"}
            </DialogTitle>
            <DialogDescription>
              {confirm === "sign"
                ? "A ZS-signed version will be generated and locked. The approved pre-signature version is preserved and the signature event is written to audit history."
                : "A comment is mandatory. The document returns to the maker or reviewer queue."}
            </DialogDescription>
          </DialogHeader>
          {confirm !== "sign" && (
            <Textarea
              placeholder="Comment (mandatory)"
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
              onClick={() =>
                confirm === "sign" ? void sign() : decline(confirm as "decline" | "return")
              }
            >
              {processing ? "Processing..." : confirm === "sign" ? "Confirm and sign" : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
