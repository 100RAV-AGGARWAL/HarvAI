import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, SectionCard, Field, EmptyState } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { fmtDate, fnForRole } from "@/lib/harvai/logic";
import type { Template } from "@/lib/harvai/types";
import { Library, Search as SearchIcon, FilePlus2 } from "lucide-react";

export const Route = createFileRoute("/templates/")({
  head: () => ({
    meta: [
      { title: "Template Library — HarvAI" },
      {
        name: "description",
        content:
          "Governed HarvAI template library with approval status, jurisdiction, reuse scope, placeholders and version history.",
      },
      { property: "og:title", content: "HarvAI Template Library" },
      { property: "og:description", content: "Approved templates that govern every document created in HarvAI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TemplateLibrary,
});

function TemplateLibrary() {
  const { templates, role } = useHarv();
  const fn = fnForRole(role);
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState("all");
  const [open, setOpen] = useState<Template | null>(null);

  const rows = useMemo(
    () =>
      templates
        .filter((t) => !fn || t.fn === fn)
        .filter((t) => status === "all" || t.status === status)
        .filter(
          (t) =>
            term === "" ||
            [t.name, t.docType, t.client, t.project, t.tags.join(" ")]
              .join(" ")
              .toLowerCase()
              .includes(term.toLowerCase()),
        ),
    [templates, fn, status, term],
  );

  return (
    <div className="pb-12">
      <PageHeader
        title={fn ? `${fn} Templates` : "Template Library"}
        description="Every document must originate from an approved template. Restricted and expired templates cannot be used for creation."
        meta={
          <>
            <Pill tone="navy">{rows.length} templates</Pill>
            <Pill tone="success">{rows.filter((t) => t.status === "Approved").length} approved</Pill>
          </>
        }
        actions={
          <div className="flex items-center gap-2">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Search templates"
                className="h-9 w-56 pl-8"
              />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-9 w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["all", "Approved", "Active", "Draft", "Under Review", "Restricted", "Expired"].map((s) => (
                  <SelectItem key={s} value={s}>
                    {s === "all" ? "All statuses" : s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Link to="/create">
              <Button size="sm">
                <FilePlus2 className="size-4" /> Create from template
              </Button>
            </Link>
          </div>
        }
      />

      <div className="px-6 py-6">
        {rows.length === 0 ? (
          <EmptyState title="No templates match" description="Adjust your filters to see more templates." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((t) => (
              <button
                key={t.id}
                onClick={() => setOpen(t)}
                className="rounded-xl border border-border bg-card p-4 text-left shadow-card transition hover:ring-2 hover:ring-ring"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">{t.name}</p>
                  <Library className="size-4 shrink-0 text-muted-foreground" />
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {t.docType} · v{t.version} · {t.jurisdiction}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <StatusBadge status={t.status} />
                  <Pill tone="muted">{t.reuseScope}</Pill>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2">
                  <Field label="Owner" value={t.owner} />
                  <Field label="Reviewer" value={t.reviewer} />
                  <Field label="Effective" value={fmtDate(t.effectiveDate)} />
                  <Field label="Last used" value={fmtDate(t.lastUsed)} />
                </dl>
              </button>
            ))}
          </div>
        )}
      </div>

      <Sheet open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {open && (
            <>
              <SheetHeader>
                <SheetTitle>{open.name}</SheetTitle>
                <SheetDescription>
                  {open.docType} · version {open.version} · {open.fn} function
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-5 px-4 pb-8">
                <dl className="grid grid-cols-2 gap-3">
                  <Field label="Status" value={<StatusBadge status={open.status} />} />
                  <Field label="Confidentiality" value={open.confidentiality} />
                  <Field label="Client" value={open.client} />
                  <Field label="Project" value={`${open.project} · ${open.projectCode}`} />
                  <Field label="Jurisdiction" value={open.jurisdiction} />
                  <Field label="Reuse scope" value={open.reuseScope} />
                  <Field label="Effective" value={fmtDate(open.effectiveDate)} />
                  <Field label="Expires" value={fmtDate(open.expirationDate)} />
                </dl>
                <SectionCard title="Placeholders">
                  <div className="flex flex-wrap gap-1.5">
                    {open.placeholders.map((p) => (
                      <span key={p} className="rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-[11px]">
                        {p}
                      </span>
                    ))}
                  </div>
                </SectionCard>
                <SectionCard title="Clause structure">
                  <ol className="space-y-3">
                    {open.sections.map((s) => (
                      <li key={s.heading}>
                        <p className="text-[13px] font-semibold text-foreground">{s.heading}</p>
                        <p className="mt-0.5 line-clamp-3 text-[12.5px] text-muted-foreground">{s.body}</p>
                      </li>
                    ))}
                  </ol>
                </SectionCard>
                <Link to="/create">
                  <Button className="w-full" size="sm" disabled={open.status === "Expired" || open.status === "Restricted"}>
                    <FilePlus2 className="size-4" /> Use this template
                  </Button>
                </Link>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
