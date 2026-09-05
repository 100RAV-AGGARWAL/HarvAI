import { toast } from "sonner";
import { exportDocx } from "@/lib/harvai/export";
import { fmtDate } from "@/lib/harvai/logic";
import type { HarvDocument } from "@/lib/harvai/types";
import { Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { Download, FileSignature, ShieldCheck } from "lucide-react";

export function VersionTimeline({ doc }: { doc: HarvDocument }) {
  if (doc.versions.length === 0)
    return <p className="text-sm text-muted-foreground">No versions recorded yet.</p>;

  return (
    <ol className="relative space-y-4 border-l border-border pl-6">
      {doc.versions.map((v) => (
        <li key={v.id} className="relative">
          <span className="absolute -left-[30px] top-1.5 flex size-4 items-center justify-center rounded-full border-2 border-card bg-teal" />
          <div className="rounded-lg border border-border bg-card p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[13px] font-semibold">
                v{v.number} — {v.label}
              </p>
              <Pill tone="muted">{v.status}</Pill>
              {v.superseded && <Pill tone="muted">Superseded</Pill>}
            </div>
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              {v.file} · Created by {v.createdBy} · {fmtDate(v.createdAt)}
            </p>
            {v.approval && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-success">
                <ShieldCheck className="size-3.5" /> {v.approval}
              </p>
            )}
            {v.signature && (
              <p className="mt-1 flex items-center gap-1.5 text-[12px] text-navy">
                <FileSignature className="size-3.5" /> {v.signature}
              </p>
            )}
            {v.comment && <p className="mt-1.5 text-[12.5px]">{v.comment}</p>}
            <Button
              variant="outline"
              size="sm"
              className="mt-2.5 h-7 text-[11.5px]"
              onClick={() =>
                exportDocx({ ...doc, version: v.number }, { title: `${doc.title} (v${v.number} — ${v.label})` })
                  .then((f) => toast.success("Word document exported", { description: f }))
                  .catch((e: Error) => toast.error("Export failed", { description: e.message }))
              }
            >
              <Download className="size-3.5" /> Download
            </Button>

          </div>
        </li>
      ))}
    </ol>
  );
}
