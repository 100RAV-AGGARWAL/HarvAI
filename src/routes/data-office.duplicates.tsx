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
import { Pill, StatusBadge } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/harvai/ActionButton";
import { Textarea } from "@/components/ui/textarea";
import { DocExportActions } from "@/components/harvai/DocExportActions";
import { can, fmtDate } from "@/lib/harvai/logic";
import type { HarvDocument } from "@/lib/harvai/types";
import { Copy, Crown, Link2, XCircle, ArrowLeftRight } from "lucide-react";

export const Route = createFileRoute("/data-office/duplicates")({
  head: () => ({
    meta: [
      { title: "Duplicate Resolution — HarvAI Data Office" },
      {
        name: "description",
        content:
          "Compare duplicate repository records side by side, inspect matching attributes and resolve by merging, linking or dismissing.",
      },
      { property: "og:title", content: "HarvAI Duplicate Resolution" },
      {
        property: "og:description",
        content:
          "Side-by-side duplicate comparison with governed merge, link and dismiss decisions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DuplicatesPage,
});

function CompareRow({ label, a, b }: { label: string; a: string; b: string }) {
  const same = a === b;
  return (
    <div className="grid grid-cols-[140px_minmax(0,1fr)_minmax(0,1fr)] items-start gap-3 border-b border-border/70 py-2 last:border-0">
      <span className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className={`text-[12.5px] ${same ? "" : "font-medium text-warning"}`}>{a || "—"}</span>
      <span className={`text-[12.5px] ${same ? "" : "font-medium text-warning"}`}>{b || "—"}</span>
    </div>
  );
}

function DocPane({ doc }: { doc: HarvDocument }) {
  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="border-b border-border px-3 py-2">
        <p className="text-[12.5px] font-medium">{doc.title}</p>
        <p className="text-[11px] text-muted-foreground">
          {doc.id} · v{doc.version}
        </p>
      </div>
      <div className="max-h-80 space-y-3 overflow-y-auto px-3 py-3">
        {doc.sections.length === 0 && (
          <p className="text-[12px] text-muted-foreground">No clause content on this record.</p>
        )}
        {doc.sections.map((s) => (
          <div key={s.id}>
            <p className="text-[12px] font-semibold">{s.heading}</p>
            <p className="mt-1 whitespace-pre-wrap text-[11.5px] leading-5 text-muted-foreground">
              {s.body}
            </p>
          </div>
        ))}
      </div>
      <div className="flex gap-2 border-t border-border px-3 py-2">
        <DocExportActions doc={doc} />
      </div>
    </div>
  );
}

function DuplicatesPage() {
  const { documents, duplicates, resolveDuplicate, role } = useHarv();
  const [selected, setSelected] = useState(duplicates[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [canonicalId, setCanonicalId] = useState("");

  const open = useMemo(() => duplicates.filter((d) => !d.resolution), [duplicates]);
  const pair = duplicates.find((p) => p.id === selected) ?? open[0] ?? duplicates[0];
  const candidate = documents.find((d) => d.id === pair?.candidateId);
  const existing = documents.find((d) => d.id === pair?.existingId);
  const allowed = can(role, "resolveDuplicate");

  if (!pair || !candidate || !existing)
    return (
      <div className="p-6">
        <EmptyState
          title="No duplicate candidates"
          description="The repository has no unresolved duplicate pairs."
          action={
            <Link to="/repository">
              <Button variant="outline">Open repository</Button>
            </Link>
          }
        />
      </div>
    );

  const decide = (outcome: "merged" | "linked" | "dismissed") => {
    if (!allowed) return toast.error("Only the Data Office can resolve duplicates");
    if (!note.trim()) return toast.error("A resolution comment is mandatory");
    if (outcome === "merged" && !canonicalId)
      return toast.error("Select which record survives as canonical before merging");
    resolveDuplicate(pair.id, outcome, note, outcome === "merged" ? canonicalId : undefined);
    toast.success(
      outcome === "merged"
        ? "Records merged — the losing record is now Superseded"
        : outcome === "linked"
          ? "Records linked as related"
          : "Candidate dismissed as not a duplicate",
    );
    setNote("");
    setCanonicalId("");
  };

  return (
    <div className="pb-12">
      <PageHeader
        title="Duplicate Resolution"
        description="System-detected duplicate pairs with a full side-by-side comparison before any merge decision."
        meta={<Pill tone="warning">{open.length} open pairs</Pill>}
      />

      <div className="grid gap-4 px-6 py-6 sm:grid-cols-3">
        <StatCard label="Open pairs" value={open.length} tone="warning" />
        <StatCard label="Resolved" value={duplicates.length - open.length} tone="success" />
        <StatCard
          label="Highest similarity"
          value={`${Math.round(Math.max(...duplicates.map((d) => d.similarity)) * 100)}%`}
        />
      </div>

      <div className="grid gap-6 px-6 xl:grid-cols-[280px_minmax(0,1fr)]">
        <SectionCard title="Detected pairs">
          <ul className="space-y-1.5">
            {duplicates.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => setSelected(p.id)}
                  className={`w-full rounded-lg border p-2.5 text-left text-[12.5px] transition ${
                    p.id === pair.id ? "border-primary bg-accent" : "border-border hover:bg-muted"
                  }`}
                >
                  <span className="font-medium">
                    {p.candidateId} ↔ {p.existingId}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    {Math.round(p.similarity * 100)}% similar ·{" "}
                    {p.resolution ? `Resolved (${p.resolution.outcome})` : "Open"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </SectionCard>

        <div className="space-y-6">
          <SectionCard
            title={`${pair.candidateId} vs ${pair.existingId}`}
            description={`Detected ${fmtDate(pair.detectedAt)} · similarity ${Math.round(pair.similarity * 100)}%`}
          >
            <div className="mb-3 flex flex-wrap gap-1.5">
              {pair.matching.map((m) => (
                <Pill key={m} tone="muted">
                  Match: {m}
                </Pill>
              ))}
            </div>
            <div className="grid grid-cols-[140px_minmax(0,1fr)_minmax(0,1fr)] gap-3 border-b border-border pb-2 text-[11px] uppercase tracking-wide text-muted-foreground">
              <span>Attribute</span>
              <span className="flex items-center gap-1.5">
                Candidate {candidate.canonical && <Crown className="size-3 text-success" />}
              </span>
              <span className="flex items-center gap-1.5">
                Existing record {existing.canonical && <Crown className="size-3 text-success" />}
              </span>
            </div>
            <CompareRow label="Record" a={candidate.id} b={existing.id} />
            <CompareRow label="Title" a={candidate.title} b={existing.title} />
            <CompareRow label="Client" a={candidate.client} b={existing.client} />
            <CompareRow
              label="Project"
              a={`${candidate.project} · ${candidate.projectCode}`}
              b={`${existing.project} · ${existing.projectCode}`}
            />
            <CompareRow label="Counterparty" a={candidate.counterparty} b={existing.counterparty} />
            <CompareRow label="Document type" a={candidate.docType} b={existing.docType} />
            <CompareRow label="Version" a={`v${candidate.version}`} b={`v${existing.version}`} />
            <CompareRow
              label="Effective"
              a={fmtDate(candidate.effectiveDate)}
              b={fmtDate(existing.effectiveDate)}
            />
            <CompareRow
              label="Expiry"
              a={fmtDate(candidate.expirationDate)}
              b={fmtDate(existing.expirationDate)}
            />
            <CompareRow
              label="Commercial value"
              a={candidate.commercialValue}
              b={existing.commercialValue}
            />
            <CompareRow
              label="Canonical"
              a={candidate.canonical ? "Yes" : "No"}
              b={existing.canonical ? "Yes" : "No"}
            />
            <div className="grid grid-cols-[140px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 py-2">
              <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Status
              </span>
              <StatusBadge status={candidate.status} />
              <StatusBadge status={existing.status} />
            </div>
          </SectionCard>

          <SectionCard
            title="Side-by-side document preview"
            description="Full clause content of both records, exportable to Word."
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <DocPane doc={candidate} />
              <DocPane doc={existing} />
            </div>
          </SectionCard>

          {pair.resolution ? (
            <SectionCard title="Resolution">
              <dl className="grid gap-3.5 sm:grid-cols-3">
                <Field label="Outcome" value={pair.resolution.outcome} />
                <Field label="Resolved by" value={pair.resolution.by} />
                <Field label="Surviving canonical" value={pair.resolution.canonicalId ?? "—"} />
              </dl>
              <p className="mt-3 text-[12.5px] text-muted-foreground">{pair.resolution.note}</p>
            </SectionCard>
          ) : (
            <SectionCard
              title="Resolve duplicate"
              description="A comment is mandatory. Merging supersedes the losing record."
            >
              <div className="grid gap-3">
                <div>
                  <p className="mb-1.5 text-[11.5px] text-muted-foreground">
                    Which record survives as canonical? (required for merge)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[candidate, existing].map((d) => (
                      <button
                        key={d.id}
                        onClick={() => setCanonicalId(d.id)}
                        className={`rounded-lg border px-3 py-1.5 text-[12px] transition ${
                          canonicalId === d.id
                            ? "border-primary bg-accent font-medium"
                            : "border-border hover:bg-muted"
                        }`}
                      >
                        {d.id} — v{d.version}
                      </button>
                    ))}
                  </div>
                </div>
                <Textarea
                  className="min-h-24"
                  placeholder="Explain the merge, link or dismissal rationale"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  <ActionButton
                    size="sm"
                    disabled={!allowed}
                    onAction={() => decide("merged")}
                    pendingLabel="Merging..."
                  >
                    <Copy className="size-4" /> Merge into canonical
                  </ActionButton>
                  <ActionButton
                    variant="outline"
                    size="sm"
                    disabled={!allowed}
                    onAction={() => decide("linked")}
                    pendingLabel="Linking..."
                  >
                    <Link2 className="size-4" /> Link as related
                  </ActionButton>
                  <ActionButton
                    variant="outline"
                    size="sm"
                    className="text-danger"
                    disabled={!allowed}
                    onAction={() => decide("dismissed")}
                    pendingLabel="Updating..."
                  >
                    <XCircle className="size-4" /> Not a duplicate
                  </ActionButton>
                  <Link to="/data-office/versions">
                    <Button variant="ghost" size="sm">
                      <ArrowLeftRight className="size-4" /> Version lineage
                    </Button>
                  </Link>
                </div>
                {!allowed && (
                  <p className="text-[12px] text-warning">
                    Switch to a Data Office persona to record a resolution.
                  </p>
                )}
              </div>
            </SectionCard>
          )}
        </div>
      </div>
    </div>
  );
}
