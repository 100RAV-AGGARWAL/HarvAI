import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { LIFECYCLE, lifecycleIndex } from "@/lib/harvai/logic";
import type { DocStatus } from "@/lib/harvai/types";
import { Check } from "lucide-react";

export function PageHeader({
  title,
  description,
  actions,
  meta,
}: {
  title: ReactNode;
  description?: string;
  actions?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-border bg-card px-6 py-5 md:flex-row md:items-start md:justify-between">
      <div className="min-w-0">
        <h1 className="truncate text-xl font-semibold tracking-tight text-foreground">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{description}</p>}
        {meta && <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
  onClick,
  active,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "default" | "warning" | "danger" | "success" | "info";
  onClick?: () => void;
  active?: boolean;
}) {
  const bar = {
    default: "bg-navy",
    warning: "bg-warning",
    danger: "bg-danger",
    success: "bg-success",
    info: "bg-info",
  }[tone];
  return (
    <Card
      onClick={onClick}
      className={cn(
        "relative gap-0 overflow-hidden rounded-xl border-border p-4 shadow-none transition",
        onClick && "cursor-pointer hover:shadow-card",
        active && "ring-2 ring-ring",
      )}
    >
      <span className={cn("absolute inset-y-0 left-0 w-1", bar)} />
      <p className="pl-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="pl-2 text-2xl font-semibold tabular-nums text-foreground">{value}</p>
      {hint && <p className="pl-2 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

export function Field({ label, value, hint }: { label: string; value?: ReactNode; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate text-sm text-foreground">{value ?? "—"}</dd>
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function SectionCard({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("gap-0 rounded-xl border-border p-0 shadow-card", className)}>
      {(title || actions) && (
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-3.5">
          <div>
            {title && <h2 className="text-sm font-semibold text-foreground">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </Card>
  );
}

export function Stepper({ status, route = "Data Office", tpa = false }: { status: DocStatus; route?: "Data Office" | "Direct"; tpa?: boolean }) {
  const full = tpa
    ? ["Draft", "Under Review", "Approved for ZS Sign-off", "ZS Signed", "Handed Off to Data Office", "Ready for Client Sign-off", "Submitted for Client Sign-off", "Client-Signed Copy Uploaded", "Client Sign-off Verified", "Published", "Canonical"] as DocStatus[]
    : LIFECYCLE;
  const handoffAt = full.indexOf("Handed Off to Data Office");
  const direct = route === "Direct";
  const steps = direct ? full.filter((s) => s !== "Handed Off to Data Office") : full;
  const rawIdx = lifecycleIndex(status);
  const tpaIndex: Partial<Record<DocStatus, number>> = {
    "Draft": 0,
    "Ready for Review": 1,
    "Under Review": 1,
    "Approved for ZS Sign-off": 2,
    "Pending ZS Sign-off": 2,
    "ZS Signed": 3,
    "Ready for Data Office Handoff": 3,
    "Handed Off to Data Office": 4,
    "Metadata Completion in Progress": 4,
    "Data Office Validation": 4,
    "Duplicate Review": 4,
    "Version Review": 4,
    "Pending Data Office Approval": 4,
    "Ready for Client Sign-off": 5,
    "Submitted for Client Sign-off": 6,
    "Awaiting Client-Signed Copy": 6,
    "Client-Signed Copy Uploaded": 7,
    "Client Sign-off Review": 7,
    "Client Sign-off Verified": 8,
    "Ready to Publish": 9,
    "Published": 9,
    "Canonical": 10,
  };
  const lifecycleStep = tpa ? (tpaIndex[status] ?? rawIdx) : rawIdx;
  const idx = direct ? Math.min(lifecycleStep > handoffAt ? lifecycleStep - 1 : lifecycleStep, steps.length - 1) : lifecycleStep;
  return (
    <div className="flex w-full items-center overflow-x-auto pb-1">
      {steps.map((s, i) => (


        <div key={s} className="flex min-w-0 flex-1 items-center">
          <div className="flex min-w-0 flex-col items-center gap-1.5 px-1">
            <div
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold",
                i < idx && "border-success bg-success text-primary-foreground",
                i === idx && "border-navy bg-navy text-navy-foreground",
                i > idx && "border-border bg-card text-muted-foreground",
              )}
            >
              {i < idx ? <Check className="size-3.5" /> : i + 1}
            </div>
            <span
              className={cn(
                "max-w-[92px] text-center text-[10px] leading-tight",
                i <= idx ? "font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              {s.replaceAll("Client", tpa ? "Vendor" : "Client")}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className={cn("h-px flex-1", i < idx ? "bg-success" : "bg-border")} />
          )}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/60 px-6 py-14 text-center">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
