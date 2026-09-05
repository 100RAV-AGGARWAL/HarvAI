import { useState } from "react";
import { toast } from "sonner";
import { Download, Eye, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { exportDocx, type ExportOverrides } from "@/lib/harvai/export";
import type { HarvDocument } from "@/lib/harvai/types";
import { Pill } from "@/components/harvai/StatusBadge";

export function useDocxExport() {
  const [busy, setBusy] = useState(false);
  const run = async (doc: HarvDocument, overrides?: ExportOverrides) => {
    setBusy(true);
    try {
      const name = await exportDocx(doc, overrides);
      toast.success("Word document exported", { description: name });
    } catch (e) {
      toast.error("Export failed", { description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

export function DocExportActions({
  doc,
  overrides,
  size = "sm",
  showPreview = true,
}: {
  doc: HarvDocument;
  overrides?: ExportOverrides;
  size?: "sm" | "default";
  showPreview?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { busy, run } = useDocxExport();
  const title = overrides?.title ?? doc.title;
  const sections = overrides?.sections ?? doc.sections;

  return (
    <>
      {showPreview && (
        <Button variant="outline" size={size} onClick={() => setOpen(true)}>
          <Eye className="size-4" /> Preview
        </Button>
      )}
      <Button variant="outline" size={size} disabled={busy} onClick={() => run(doc, overrides)}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} Export Word
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[88vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Document preview — Word layout</DialogTitle>
            <DialogDescription>
              {doc.id} · version {doc.version} · {doc.status}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-border bg-muted/40 p-4">
            <article className="mx-auto max-w-2xl rounded-md bg-card px-10 py-10 font-serif text-[13.5px] leading-7 shadow-card">
              <div className="mb-6 flex justify-end">
                <Pill tone="muted">{doc.confidentiality}</Pill>
              </div>
              <h2 className="mb-1 text-center font-sans text-base font-semibold uppercase tracking-wide">{title}</h2>
              <p className="mb-6 text-center font-sans text-[11px] text-muted-foreground">
                {doc.docType} · {doc.client} · {doc.project} ({doc.projectCode})
              </p>
              {sections.map((s, i) => (
                <div key={i} className="mb-5">
                  <h3 className="mb-1 font-sans text-[13px] font-semibold">{s.heading}</h3>
                  <p className="whitespace-pre-wrap">{s.body}</p>
                </div>
              ))}
              {doc.zsSignature && (
                <div className="mt-8 border-t border-border pt-4 font-sans text-[12px]">
                  <p className="font-semibold">Execution</p>
                  <p>
                    Signed for ZS by {doc.zsSignature.name} — {doc.zsSignature.title} ({doc.zsSignature.date})
                  </p>
                  {doc.clientCopy && <p>Client-signed copy on file: {doc.clientCopy.fileName}</p>}
                </div>
              )}
            </article>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Close
            </Button>
            <Button disabled={busy} onClick={() => run(doc, overrides)}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} Download .docx
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
