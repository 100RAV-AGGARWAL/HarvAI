import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useHarv } from "@/lib/harvai/store";
import { PageHeader, SectionCard, EmptyState, StatCard } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { daysToExpiry, fmtDate, isExpired, isExpiringSoon, isPublishedRecord } from "@/lib/harvai/logic";
import { RefreshCw, Timer } from "lucide-react";

export const Route = createFileRoute("/lifecycle/renewals")({
  head: () => ({
    meta: [
      { title: "Expiry & Renewals — HarvAI" },
      { name: "description", content: "Track published records approaching expiry, expired agreements and renewal cycles in progress across the HarvAI repository." },
      { property: "og:title", content: "HarvAI Expiry & Renewals" },
      { property: "og:description", content: "Post-publication lifecycle: expiry monitoring and governed renewals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RenewalsPage,
});

function RenewalsPage() {
  const { documents } = useHarv();
  const expiring = useMemo(() => documents.filter((d) => isExpiringSoon(d) && !isExpired(d)), [documents]);
  const expired = useMemo(() => documents.filter((d) => isExpired(d)), [documents]);
  const renewals = useMemo(() => documents.filter((d) => !!d.renewalOf || d.status === "Renewal in Progress"), [documents]);

  const Row = ({ id, title, status, expiry }: { id: string; title: string; status: string; expiry: string }) => (
    <li className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 py-2.5 last:border-0">
      <div>
        <p className="text-[13px] font-medium">{title}</p>
        <p className="text-[11.5px] text-muted-foreground">{id} · expires {fmtDate(expiry)}</p>
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={status} />
        <Link to="/publish/$docId" params={{ docId: id }}>
          <Button size="sm" variant="outline"><RefreshCw className="size-4" /> Manage</Button>
        </Link>
      </div>
    </li>
  );

  return (
    <div className="pb-12">
      <PageHeader
        title="Expiry & renewals"
        description="What happens after publication — expiry monitoring, renewal drafting and supersession of the outgoing record."
        meta={<Pill tone="warning"><Timer className="size-3" /> {expiring.length} expiring within 90 days</Pill>}
      />
      <div className="grid gap-4 px-6 py-6 sm:grid-cols-4">
        <StatCard label="Published records" value={documents.filter(isPublishedRecord).length} />
        <StatCard label="Expiring soon" value={expiring.length} tone="warning" />
        <StatCard label="Expired" value={expired.length} tone="danger" />
        <StatCard label="Renewals in flight" value={renewals.length} tone="success" />
      </div>

      <div className="grid gap-6 px-6 xl:grid-cols-2">
        <SectionCard title="Expiring within 90 days">
          {expiring.length === 0 ? <EmptyState title="Nothing expiring soon" /> : (
            <ul>{expiring.map((d) => <Row key={d.id} id={d.id} title={`${d.title} · ${daysToExpiry(d)} days left`} status={d.status} expiry={d.expirationDate} />)}</ul>
          )}
        </SectionCard>
        <SectionCard title="Expired records">
          {expired.length === 0 ? <EmptyState title="No expired records" /> : (
            <ul>{expired.map((d) => <Row key={d.id} id={d.id} title={d.title} status={d.status} expiry={d.expirationDate} />)}</ul>
          )}
        </SectionCard>
        <SectionCard title="Renewal cycles" description="Renewal drafts re-enter the standard lifecycle from drafting.">
          {renewals.length === 0 ? <EmptyState title="No renewals in progress" /> : (
            <ul>
              {renewals.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 py-2.5 last:border-0">
                  <div>
                    <p className="text-[13px] font-medium">{d.title}</p>
                    <p className="text-[11.5px] text-muted-foreground">{d.id} · renewal of {d.renewalOf ?? "—"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={d.status} />
                    <Link to="/documents/$docId" params={{ docId: d.id }}><Button size="sm" variant="outline">Open</Button></Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
