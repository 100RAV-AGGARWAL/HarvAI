import { cn } from "@/lib/utils";
import { TONE_CLASS, toneFor } from "@/lib/harvai/logic";

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
        TONE_CLASS[toneFor(status)],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      {status}
    </span>
  );
}

export function Pill({
  children,
  tone = "muted",
  className,
}: {
  children: React.ReactNode;
  tone?: "muted" | "teal" | "navy" | "success" | "warning" | "danger" | "escalate";
  className?: string;
}) {
  const tones = {
    muted: "bg-muted text-muted-foreground border-border",
    teal: "bg-teal/10 text-teal border-teal/25",
    navy: "bg-navy/8 text-navy border-navy/20",
    success: "bg-success-soft text-success border-success/30",
    warning: "bg-warning-soft text-warning border-warning/30",
    danger: "bg-danger-soft text-danger border-danger/30",
    escalate: "bg-escalate-soft text-escalate border-escalate/30",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
