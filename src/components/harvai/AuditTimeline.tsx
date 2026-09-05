import { fmtDateTime } from "@/lib/harvai/logic";
import type { AuditEvent } from "@/lib/harvai/types";
import { Pill } from "@/components/harvai/StatusBadge";

export function AuditTimeline({ events }: { events: AuditEvent[] }) {
  if (events.length === 0)
    return <p className="text-sm text-muted-foreground">No audit events recorded yet.</p>;

  return (
    <ol className="relative space-y-3 border-l border-border pl-6">
      {events.map((e) => (
        <li key={e.id} className="relative">
          <span className="absolute -left-[27px] top-2 size-2.5 rounded-full bg-navy" />
          <div className="rounded-lg border border-border bg-card p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[13px] font-semibold">{e.action}</p>
              {e.version && <Pill tone="muted">v{e.version}</Pill>}
              <span className="ml-auto text-[11px] text-muted-foreground">{fmtDateTime(e.at)}</span>
            </div>
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              {e.user} · {e.role} · {e.session}
            </p>
            {(e.previous || e.next) && (
              <p className="mt-1.5 text-[12px]">
                <span className="text-muted-foreground">Previous:</span> {e.previous ?? "—"}{" "}
                <span className="mx-1 text-muted-foreground">→</span>
                <span className="text-muted-foreground">New:</span> {e.next ?? "—"}
              </p>
            )}
            {e.comment && <p className="mt-1 text-[12.5px] italic">"{e.comment}"</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
