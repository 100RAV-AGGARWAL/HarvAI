import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useHarv, newVersion } from "@/lib/harvai/store";
import { PageHeader, SectionCard, Field, EmptyState } from "@/components/harvai/Primitives";
import { StatusBadge, Pill } from "@/components/harvai/StatusBadge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/harvai/ActionButton";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { DocExportActions } from "@/components/harvai/DocExportActions";
import {
  can,
  fmtDate,
  daysToExpiry,
  isExpired,
  isExpiringSoon,
  isPublishedRecord,
  publicationRouteOf,
} from "@/lib/harvai/logic";
import { BookCheck, Crown, Globe2, RefreshCw, Timer } from "lucide-react";

export const Route = createFileRoute("/publish/$docId")({
  head: ({ params }) => ({
    meta: [
      { title: `Publication — ${params.docId} · HarvAI` },
      {
        name: "description",
        content:
          "Publish a verified document to the central repository, designate it canonical, and manage expiry and renewal of the published record.",
      },
      { property: "og:title", content: "HarvAI Publication & Renewal" },
      {
        property: "og:description",
        content:
          "Governed publication, canonical designation, expiry tracking and renewal initiation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PublishPage,
});

const CHECKS = [
  "Client-signed copy verified against the sent version",
  "Identity and retention metadata complete",
  "No unresolved duplicate candidates",
  "Access classification applied",
];

function PublishPage() {
  const { docId } = Route.useParams();
  const { getDoc, transition, updateDoc, addDocument, role, currentUser, notify, logAudit } =
    useHarv();
  const navigate = useNavigate();
  const doc = getDoc(docId);
  const [checked, setChecked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [renewNote, setRenewNote] = useState("");

  if (!doc)
    return (
      <div className="p-6">
        <EmptyState title="Document not found" />
      </div>
    );

  const route = publicationRouteOf(doc);
  const published = isPublishedRecord(doc);
  const canDirect = can(role, "publishDirect", doc);
  const canRepo = can(role, "publishRecord");
  const canPublish = !published && (canDirect || (canRepo && route === "Data Office"));
  const canRenew = can(role, "renew", doc);
  const days = daysToExpiry(doc);

  const toggle = (c: string) =>
    setChecked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));

  const publish = (canonical: boolean) => {
    if (checked.length < CHECKS.length) return toast.error("Complete every publication check");
    transition(doc.id, canonical ? "Canonical" : "Published", {
      action: `Record published to repository (${route} route)${canonical ? " and designated canonical" : ""}`,
      comment: note || `Published via the ${route.toLowerCase()} route`,
      version: newVersion(
        doc.version,
        "Published Record",
        currentUser.name,
        canonical ? "Canonical" : "Published",
      ),
      patch: {
        published: true,
        canonical,
        locked: true,
        metadataCompleteness: 100,
        publication: {
          by: currentUser.name,
          at: new Date().toISOString().slice(0, 10),
          route,
          comment: note,
        },
      },
    });
    notify({
      title: canonical ? "Canonical record published" : "Record published",
      body: `${doc.id} is live in the repository.`,
      roles: ["Legal Counsel", "HR User", "Data Office User", "Leadership / Audit"],
      link: `/repository`,
      tone: "success",
    });
    toast.success(canonical ? "Published as canonical record" : "Published to repository");
  };

  const markExpired = () => {
    transition(doc.id, "Expired", {
      action: "Record marked expired",
      comment: `Expired on ${fmtDate(doc.expirationDate)}`,
    });
    toast.message("Record marked expired");
  };

  const initiateRenewal = () => {
    if (!renewNote.trim()) return toast.error("Add a renewal rationale");
    const id = `DOC-2026-${Math.floor(1000 + Math.random() * 8999)}`;
    const now = new Date().toISOString();
    addDocument({
      ...doc,
      id,
      title: `${doc.title.replace(/\s*\(Renewal\)$/, "")} (Renewal)`,
      status: "Renewal in Progress",
      version: "0.1",
      locked: false,
      canonical: false,
      published: false,
      publication: undefined,
      zsSignature: undefined,
      clientSignature: undefined,
      clientCopy: undefined,
      verification: undefined,
      handoff: undefined,
      renewalOf: doc.id,
      renewalNotes: renewNote,
      ownerId: currentUser.id,
      createdAt: now,
      updatedAt: now,
      comments: [],
      versions: [
        newVersion("0.1", "Renewal draft", currentUser.name, "Renewal in Progress", {
          comment: renewNote,
        }),
      ],
      metadataCompleteness: 60,
    });
    updateDoc(doc.id, { renewedBy: id, status: "Renewal Initiated" });
    logAudit({
      docId: doc.id,
      action: "Renewal initiated",
      comment: `${renewNote} — renewal draft ${id}`,
    });
    notify({
      title: "Renewal initiated",
      body: `${doc.id} renewal draft ${id} created.`,
      roles: ["Legal Counsel", "HR User", "Data Office User"],
      link: `/editor/${id}`,
      tone: "info",
    });
    toast.success("Renewal draft created", { description: id });
    navigate({ to: "/editor/$docId", params: { docId: id } });
  };

  return (
    <div className="pb-12">
      <PageHeader
        title="Publication & renewal"
        description={`${doc.title} · ${doc.id} · v${doc.version}`}
        meta={
          <>
            <StatusBadge status={doc.status} />
            <Pill tone={route === "Direct" ? "teal" : "navy"}>{route} publication route</Pill>
            {doc.canonical && (
              <Pill tone="success">
                <Crown className="size-3" /> Canonical
              </Pill>
            )}
            {isExpiringSoon(doc) && (
              <Pill tone="warning">
                <Timer className="size-3" /> Expires in {days} days
              </Pill>
            )}
            {isExpired(doc) && <Pill tone="danger">Expired</Pill>}
          </>
        }
        actions={<DocExportActions doc={doc} />}
      />

      <div className="grid gap-6 px-6 py-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          {!published ? (
            <SectionCard
              title="Publish to repository"
              description={
                route === "Direct"
                  ? "This document is configured for direct publication by the owning function — no Data Office handoff required."
                  : "Data Office publication of the verified record."
              }
            >
              <ul className="space-y-2.5">
                {CHECKS.map((c) => (
                  <li key={c} className="flex items-start gap-2.5">
                    <Checkbox
                      id={c}
                      checked={checked.includes(c)}
                      onCheckedChange={() => toggle(c)}
                      disabled={!canPublish}
                    />
                    <label htmlFor={c} className="text-[12.5px] leading-5">
                      {c}
                    </label>
                  </li>
                ))}
              </ul>
              <Textarea
                className="mt-4 min-h-20"
                placeholder="Publication comment (optional)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={!canPublish}
              />
              <div className="mt-4 flex flex-wrap gap-2">
                <ActionButton
                  size="sm"
                  disabled={!canPublish}
                  onAction={() => publish(false)}
                  pendingLabel="Publishing..."
                >
                  <Globe2 className="size-4" /> Publish record
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="outline"
                  disabled={!canPublish}
                  onAction={() => publish(true)}
                  pendingLabel="Publishing..."
                >
                  <Crown className="size-4" /> Publish as canonical
                </ActionButton>
              </div>
              {!canPublish && (
                <p className="mt-3 text-[12.5px] text-warning">
                  {route === "Direct"
                    ? "Direct publication opens to the owning function once client sign-off is verified."
                    : "Data Office publishes this record after handoff, metadata completion and canonical review."}
                </p>
              )}
            </SectionCard>
          ) : (
            <SectionCard
              title="Published record"
              description="This record is live in the central repository."
            >
              <dl className="grid gap-4 sm:grid-cols-3">
                <Field label="Published by" value={doc.publication?.by ?? "—"} />
                <Field label="Published on" value={fmtDate(doc.publication?.at)} />
                <Field label="Route" value={doc.publication?.route ?? route} />
                <Field label="Effective" value={fmtDate(doc.effectiveDate)} />
                <Field label="Expires" value={fmtDate(doc.expirationDate)} />
                <Field label="Canonical" value={doc.canonical ? "Yes" : "No"} />
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to="/repository">
                  <Button variant="outline" size="sm">
                    <BookCheck className="size-4" /> Open repository
                  </Button>
                </Link>
                {!doc.canonical && canRepo && (
                  <ActionButton
                    size="sm"
                    variant="outline"
                    pendingLabel="Updating..."
                    onAction={() => {
                      updateDoc(doc.id, { canonical: true });
                      transition(doc.id, "Canonical", { action: "Designated canonical" });
                      toast.success("Designated canonical");
                    }}
                  >
                    <Crown className="size-4" /> Designate canonical
                  </ActionButton>
                )}
              </div>
            </SectionCard>
          )}

          {published && (
            <SectionCard
              title="Expiry & renewal"
              description="Lifecycle continues after publication: expiry monitoring, renewal and supersession."
            >
              <dl className="grid gap-4 sm:grid-cols-3">
                <Field label="Expiration date" value={fmtDate(doc.expirationDate)} />
                <Field label="Days remaining" value={Number.isFinite(days) ? `${days}` : "—"} />
                <Field label="Renewal draft" value={doc.renewedBy ?? "None"} />
              </dl>
              <Textarea
                className="mt-4 min-h-20"
                placeholder="Renewal rationale (mandatory)"
                value={renewNote}
                onChange={(e) => setRenewNote(e.target.value)}
                disabled={!canRenew}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <ActionButton
                  size="sm"
                  disabled={!canRenew || !!doc.renewedBy}
                  onAction={initiateRenewal}
                  pendingLabel="Creating renewal..."
                >
                  <RefreshCw className="size-4" /> Initiate renewal
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="outline"
                  className="text-danger"
                  disabled={!canRenew || doc.status === "Expired"}
                  onAction={markExpired}
                  pendingLabel="Updating..."
                >
                  <Timer className="size-4" /> Mark expired
                </ActionButton>
                <Link to="/lifecycle/renewals">
                  <Button size="sm" variant="ghost">
                    All renewals
                  </Button>
                </Link>
              </div>
              {!canRenew && (
                <p className="mt-3 text-[12.5px] text-muted-foreground">
                  Renewal opens to the owning function and Data Office within 90 days of expiry.
                </p>
              )}
            </SectionCard>
          )}
        </div>

        <div className="space-y-6">
          <SectionCard title="Record summary">
            <dl className="grid gap-3.5">
              <Field label="Client" value={doc.client} />
              <Field label="Project" value={`${doc.project} · ${doc.projectCode}`} />
              <Field label="Counterparty" value={doc.counterparty} />
              <Field label="Confidentiality" value={doc.confidentiality} />
              <Field label="Renewal of" value={doc.renewalOf ?? "—"} />
            </dl>
          </SectionCard>
          <Link to="/documents/$docId" params={{ docId: doc.id }}>
            <Button variant="outline" size="sm" className="w-full">
              Open full document record
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
