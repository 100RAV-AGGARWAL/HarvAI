import { Link } from "@tanstack/react-router";
import { GitBranch, Link2 } from "lucide-react";
import { linkedDocumentFamily } from "@/lib/harvai/logic";
import type { HarvDocument } from "@/lib/harvai/types";
import { Pill } from "@/components/harvai/StatusBadge";

export function LinkageTree({
  document,
  documents,
}: {
  document: HarvDocument;
  documents: HarvDocument[];
}) {
  const family = linkedDocumentFamily(documents, document);
  const rootId = document.linkage?.sourceDocumentId ?? document.id;
  const root = documents.find((candidate) => candidate.id === rootId) ?? document;
  const branches = family
    .filter((candidate) => candidate.id !== root.id)
    .sort((a, b) => (a.linkage?.requestedAt ?? "").localeCompare(b.linkage?.requestedAt ?? ""));

  if (!document.linkage && branches.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border px-4 py-5 text-center text-[12.5px] text-muted-foreground">
        This record has no project reuse branches.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-surface/60 p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy text-navy-foreground">
          <GitBranch className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/documents/$docId"
              params={{ docId: root.id }}
              className="truncate text-[13px] font-semibold hover:underline"
            >
              {root.title}
            </Link>
            <Pill tone="success">Source agreement</Pill>
          </div>
          <p className="mt-0.5 text-[11.5px] text-muted-foreground">
            {root.id} · {root.client} · projects{" "}
            {Array.from(new Set([root.projectCode, ...(root.linkedProjectCodes ?? [])])).join(", ")}
          </p>

          <div className="relative ml-3 mt-4 border-l-2 border-teal/30 pl-6">
            {branches.map((branch) => (
              <div key={branch.id} className="relative pb-4 last:pb-0">
                <span className="absolute -left-[26px] top-3 h-px w-5 bg-teal/40" />
                <span className="absolute -left-[30px] top-2 size-2 rounded-full border-2 border-teal bg-card" />
                <div className="rounded-lg border border-border bg-card px-3 py-2.5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      to="/documents/$docId"
                      params={{ docId: branch.id }}
                      className="flex items-center gap-1.5 text-[12.5px] font-medium hover:underline"
                    >
                      <Link2 className="size-3.5 text-teal" /> {branch.project} ·{" "}
                      {branch.projectCode}
                    </Link>
                    <Pill
                      tone={
                        branch.linkage?.approvalStatus === "Approved"
                          ? "success"
                          : branch.linkage?.approvalStatus === "Rejected"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {branch.linkage?.approvalStatus ?? branch.status}
                    </Pill>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {branch.id} · requested {branch.linkage?.requestedAt.slice(0, 10)} ·{" "}
                    {branch.dataSet || "Dataset not specified"}
                  </p>
                  {branch.linkage?.approvedAt && (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Approved {branch.linkage.approvedAt.slice(0, 10)} by{" "}
                      {branch.linkage.approvedBy}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
