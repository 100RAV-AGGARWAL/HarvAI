import type { DocStatus, HarvDocument, RecordForm, Role } from "./types";

export type Tone =
  | "draft"
  | "progress"
  | "pending"
  | "returned"
  | "approved"
  | "rejected"
  | "escalated"
  | "archived"
  | "expiring";

const TONES: Record<string, Tone> = {
  Draft: "draft",
  "Request Draft": "draft",
  "Ready for Review": "progress",
  "Under Review": "pending",
  "Request Submitted": "progress",
  "Request Under Review": "pending",
  "Returned for Changes": "returned",
  "Request Returned": "returned",
  "Handoff Returned": "returned",
  Rejected: "rejected",
  "Request Rejected": "rejected",
  Escalated: "escalated",
  "Approved for ZS Sign-off": "approved",
  "Pending ZS Sign-off": "pending",
  "ZS Signed": "approved",
  "Ready for Client Sign-off": "progress",
  "Submitted for Client Sign-off": "progress",
  "Awaiting Client-Signed Copy": "pending",
  "Client-Signed Copy Uploaded": "progress",
  "Client Sign-off Review": "pending",
  "Client Sign-off Verified": "approved",
  "Client Sign-off Issue Identified": "rejected",
  "Ready for Data Office Handoff": "progress",
  "Handed Off to Data Office": "progress",
  "Request Routed": "progress",
  "Metadata Completion in Progress": "progress",
  "Data Office Validation": "pending",
  "Duplicate Review": "pending",
  "Version Review": "pending",
  "Pending Data Office Approval": "pending",
  "Ready to Publish": "progress",
  Published: "approved",
  Canonical: "approved",
  Superseded: "archived",
  Archived: "archived",
  "Expiring Soon": "expiring",
  Expired: "rejected",
  "Renewal Initiated": "progress",
  "Renewal in Progress": "progress",
  Renewed: "approved",
  "Pending Link Approval": "pending",
  "Linked Record": "approved",
};

export const toneFor = (status: string): Tone => TONES[status] ?? "draft";

export const TONE_CLASS: Record<Tone, string> = {
  draft: "bg-muted text-muted-foreground border-border",
  progress: "bg-info-soft text-info border-info/25",
  pending: "bg-warning-soft text-warning border-warning/30",
  returned: "bg-returned-soft text-returned border-returned/30",
  approved: "bg-success-soft text-success border-success/30",
  rejected: "bg-danger-soft text-danger border-danger/30",
  escalated: "bg-escalate-soft text-escalate border-escalate/30",
  archived: "bg-muted text-muted-foreground/70 border-border",
  expiring: "bg-warning-soft text-warning border-warning/40",
};

export const LIFECYCLE: DocStatus[] = [
  "Draft",
  "Under Review",
  "Approved for ZS Sign-off",
  "ZS Signed",
  "Submitted for Client Sign-off",
  "Client-Signed Copy Uploaded",
  "Client Sign-off Verified",
  "Handed Off to Data Office",
  "Published",
  "Canonical",
];

export const lifecycleIndex = (status: DocStatus) => {
  const map: Record<string, number> = {
    Draft: 0,
    "Ready for Review": 1,
    "Under Review": 1,
    "Returned for Changes": 1,
    Rejected: 1,
    Escalated: 1,
    "Approved for ZS Sign-off": 2,
    "Pending ZS Sign-off": 2,
    "ZS Signed": 3,
    "Ready for Client Sign-off": 3,
    "Submitted for Client Sign-off": 4,
    "Awaiting Client-Signed Copy": 4,
    "Client-Signed Copy Uploaded": 5,
    "Client Sign-off Review": 5,
    "Client Sign-off Issue Identified": 5,
    "Client Sign-off Verified": 6,
    "Ready for Data Office Handoff": 6,
    "Handed Off to Data Office": 7,
    "Metadata Completion in Progress": 7,
    "Data Office Validation": 7,
    "Duplicate Review": 7,
    "Version Review": 7,
    "Pending Data Office Approval": 7,
    "Ready to Publish": 8,
    Published: 8,
    Canonical: 9,
    Superseded: 9,
    Archived: 9,
    "Expiring Soon": 9,
    Expired: 9,
    "Renewal Initiated": 9,
    "Renewal in Progress": 9,
    Renewed: 9,
    "Pending Link Approval": 6,
    "Linked Record": 9,
  };
  return map[status] ?? 0;
};

export const fnForRole = (role: Role): "Legal" | "HR" | null =>
  role === "Legal Counsel" || role === "Legal Reviewer"
    ? "Legal"
    : role === "HR User" || role === "HR Reviewer"
      ? "HR"
      : null;

const IN_REVIEW: DocStatus[] = ["Ready for Review", "Under Review", "Escalated"];
const PENDING_ZS: DocStatus[] = ["Approved for ZS Sign-off", "Pending ZS Sign-off"];
const CLIENT: DocStatus[] = [
  "Ready for Client Sign-off",
  "Submitted for Client Sign-off",
  "Awaiting Client-Signed Copy",
];

/** A TPA is handed to Data Office after ZS sign-off, before vendor execution. */
export const isTpaAwaitingInitialHandoff = (d: HarvDocument) =>
  isTPA(d) &&
  !d.handoff &&
  ["ZS Signed", "Ready for Client Sign-off", "Ready for Data Office Handoff"].includes(d.status);
const SIGNED_COPY: DocStatus[] = [
  "Client-Signed Copy Uploaded",
  "Client Sign-off Review",
  "Client Sign-off Issue Identified",
];
const HANDED: DocStatus[] = [
  "Handed Off to Data Office",
  "Metadata Completion in Progress",
  "Data Office Validation",
  "Duplicate Review",
  "Version Review",
  "Pending Data Office Approval",
  "Ready to Publish",
  "Published",
  "Canonical",
];

export const QUEUES: Record<
  string,
  { label: string; description: string; match: (d: HarvDocument) => boolean }
> = {
  all: {
    label: "All Documents",
    description: "Every document visible to your role.",
    match: () => true,
  },
  intake: {
    label: "Intake Queue",
    description: "Approved business requests routed to your function.",
    match: (d) => d.status === "Draft" && d.version === "0.1",
  },
  drafts: {
    label: "My Drafts",
    description: "Documents you are still authoring.",
    match: (d) => d.status === "Draft",
  },
  "in-review": {
    label: "Review in Progress",
    description: "Submitted documents awaiting reviewer decision.",
    match: (d) => IN_REVIEW.includes(d.status),
  },
  "review-queue": {
    label: "Review Queue",
    description: "Documents assigned to you for internal review.",
    match: (d) =>
      IN_REVIEW.includes(d.status) ||
      (d.status === "Pending Link Approval" && d.linkage?.approvalRoute === "Reviewer"),
  },
  returned: {
    label: "Returned Documents",
    description: "Returned for changes — reopened in the maker queue.",
    match: (d) => d.status === "Returned for Changes" || d.status === "Handoff Returned",
  },
  approved: {
    label: "Approved Documents",
    description: "Internally approved content.",
    match: (d) => lifecycleIndex(d.status) >= 2,
  },
  escalated: {
    label: "Escalations",
    description: "Escalated items requiring attention.",
    match: (d) => d.status === "Escalated",
  },
  "pending-zs": {
    label: "Pending ZS Sign-off",
    description: "Internally approved and awaiting an authorized ZS signatory.",
    match: (d) => PENDING_ZS.includes(d.status),
  },
  "zs-signed": {
    label: "ZS Signed",
    description: "Documents carrying a ZS signature.",
    match: (d) => !!d.zsSignature,
  },
  "client-signoff": {
    label: "Client Sign-off",
    description: "Locked documents in external execution.",
    match: (d) => CLIENT.includes(d.status) && !isTpaAwaitingInitialHandoff(d),
  },
  "signed-copy": {
    label: "Signed-Copy Review",
    description: "Returned signed copies awaiting verification.",
    match: (d) => SIGNED_COPY.includes(d.status),
  },
  "ready-handoff": {
    label: "Ready for Handoff",
    description: "Verified documents ready for Data Office.",
    match: (d) =>
      d.status === "Client Sign-off Verified" ||
      d.status === "Ready for Data Office Handoff" ||
      isTpaAwaitingInitialHandoff(d),
  },
  published: {
    label: "Published Records",
    description: "Records published to the central repository.",
    match: (d) => !!d.published || d.status === "Published" || d.status === "Canonical",
  },
  expiring: {
    label: "Expiring & Expired",
    description: "Records approaching or past their expiration date.",
    match: (d) => d.status === "Expiring Soon" || d.status === "Expired" || isExpiringSoon(d),
  },
  renewals: {
    label: "Renewals",
    description: "Renewal cycles in progress.",
    match: (d) =>
      ["Renewal Initiated", "Renewal in Progress", "Renewed"].includes(d.status) || !!d.renewalOf,
  },
  "handed-off": {
    label: "Handed Off Documents",
    description: "Read-only records owned by Data Office.",
    match: (d) => HANDED.includes(d.status),
  },
};

export const DAY = 86_400_000;

/** Reference "today" for the demo dataset. */
export const TODAY = new Date("2026-08-06T00:00:00Z");

export const daysToExpiry = (d: HarvDocument) =>
  d.expirationDate
    ? Math.round((new Date(d.expirationDate).getTime() - TODAY.getTime()) / DAY)
    : Infinity;

export const isPublishedRecord = (d: HarvDocument) =>
  !!d.published || ["Published", "Canonical", "Renewed", "Linked Record"].includes(d.status);

const normalizedWords = (value = "") =>
  new Set(
    value
      .toLowerCase()
      .match(/[a-z0-9]+/g)
      ?.filter((word) => word.length > 2) ?? [],
  );

const textSimilarity = (left = "", right = "") => {
  const a = normalizedWords(left);
  const b = normalizedWords(right);
  if (!a.size || !b.size) return 0;
  const shared = [...a].filter((word) => b.has(word)).length;
  return shared / new Set([...a, ...b]).size;
};

export interface ReuseMatchInput {
  client: string;
  counterparty: string;
  docType: string;
  templateId: string;
  purpose: string;
  dataSet?: string;
  projectCode: string;
}

/** Scores executed agreements against the metadata entered during creation. */
export const reuseMatchScore = (input: ReuseMatchInput, candidate: HarvDocument) => {
  if (!isPublishedRecord(candidate) || candidate.status === "Superseded") return 0;
  if (candidate.linkage) return 0;
  if (candidate.projectCode === input.projectCode) return 0;
  if (candidate.client.trim().toLowerCase() !== input.client.trim().toLowerCase()) return 0;
  if (candidate.docType.trim().toLowerCase() !== input.docType.trim().toLowerCase()) return 0;
  if (input.templateId && input.templateId !== "blank" && candidate.templateId !== input.templateId)
    return 0;
  if (
    input.counterparty.trim() &&
    candidate.counterparty.trim().toLowerCase() !== input.counterparty.trim().toLowerCase()
  )
    return 0;

  const purposeSimilarity = textSimilarity(input.purpose, candidate.purpose);
  if (input.purpose.trim() && purposeSimilarity < 0.12) return 0;
  const candidateDataContext = [
    candidate.dataSet,
    candidate.purpose,
    ...candidate.sections.map((section) => section.body),
  ].join(" ");
  const dataSimilarity = textSimilarity(input.dataSet, candidateDataContext);
  if (input.dataSet?.trim() && dataSimilarity === 0) return 0;

  let score = 55;
  if (candidate.templateId === input.templateId) score += 15;
  if (
    input.counterparty.trim() &&
    candidate.counterparty.trim().toLowerCase() === input.counterparty.trim().toLowerCase()
  )
    score += 15;
  if (input.dataSet?.trim()) score += Math.round(dataSimilarity * 10);
  score += Math.round(purposeSimilarity * 15);
  return Math.min(score, 100);
};

export const linkedDocumentFamily = (documents: HarvDocument[], doc: HarvDocument) => {
  const rootId = doc.linkage?.sourceDocumentId ?? doc.id;
  return documents.filter(
    (candidate) => candidate.id === rootId || candidate.linkage?.sourceDocumentId === rootId,
  );
};

export const isExpired = (d: HarvDocument) =>
  d.status === "Expired" || (isPublishedRecord(d) && daysToExpiry(d) < 0 && d.status !== "Renewed");

export const isExpiringSoon = (d: HarvDocument) => {
  const n = daysToExpiry(d);
  return isPublishedRecord(d) && n >= 0 && n <= 90;
};

/** Third-party agreements are the only paper that must go through Data Office. */
export const isTPA = (d: { docType: string }) => /\bTPA\b|Third Party Agreement/i.test(d.docType);

export const externalPartyLabel = (d: { docType: string }) => (isTPA(d) ? "Vendor" : "Client");

export const hasProjectCode = (d: { projectCode?: string }) => Boolean(d.projectCode?.trim());

export const waitForProcessing = (duration = 450) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, duration));

export const missingHandoffFields = (d: HarvDocument) => {
  const required: [keyof HarvDocument, string][] = [
    ["title", "Document title"],
    ["client", "Client"],
    ["project", "Project"],
    ["projectCode", "Project code"],
    ["counterparty", "Counterparty / employee"],
    ["clientSignatory", "Client/vendor signatory"],
    ["jurisdiction", "Jurisdiction"],
    ["effectiveDate", "Effective date"],
    ["expirationDate", "Expiration date"],
    ["purpose", "Business purpose"],
  ];
  return required.filter(([key]) => !String(d[key] ?? "").trim()).map(([, label]) => label);
};

export const missingApprovalFields = (d: HarvDocument) => {
  const required: [keyof HarvDocument, string][] = [
    ["title", "Document title"],
    ["docType", "Document type"],
    ["client", "Client"],
    ["project", "Project"],
    ["projectCode", "Project code"],
    ["counterparty", "Counterparty / employee"],
    ["reviewerId", "Assigned reviewer"],
    ["zsSignatoryId", "ZS signatory"],
    ["clientSignatory", "Client/vendor signatory"],
    ["jurisdiction", "Jurisdiction"],
    ["confidentiality", "Confidentiality"],
    ["effectiveDate", "Effective date"],
    ["expirationDate", "Expiration date"],
    ["dueDate", "Review due date"],
    ["commercialValue", "Commercial value"],
    ["purpose", "Business purpose"],
  ];
  return required.filter(([key]) => !String(d[key] ?? "").trim()).map(([, label]) => label);
};

export const metadataCompletenessOf = (d: HarvDocument) => {
  if (d.record) {
    const recordKeys: (keyof RecordForm)[] = [
      "recordTitle",
      "repositoryDocType",
      "recordCategory",
      "recordStatus",
      "finalStatus",
      "signedStatus",
      "canonicalEligibility",
      "partner",
      "vendor",
      "projectAliases",
      "dataOfficeOwner",
      "confidentiality",
      "accessGroup",
      "restrictedUsers",
      "retentionClass",
      "retentionPeriod",
      "legalHold",
      "archiveDate",
      "executionDate",
      "renewalDate",
      "terminationDate",
      "publicationDate",
      "versionNumber",
      "previousVersion",
      "signedVersion",
      "supersededRecord",
      "parentAgreement",
      "relatedDocuments",
      "notes",
    ];
    const filled = recordKeys.filter((key) => String(d.record?.[key] ?? "").trim()).length;
    return Math.round((filled / recordKeys.length) * 100);
  }
  const requiredCount = 16;
  return Math.round(((requiredCount - missingApprovalFields(d).length) / requiredCount) * 100);
};

export const publicationRouteOf = (d: HarvDocument) =>
  d.publicationRoute ?? (isTPA(d) ? "Data Office" : "Direct");

export function visibleDocs(docs: HarvDocument[], role: Role, userId: string) {
  const fn = fnForRole(role);
  if (fn) return docs.filter((d) => d.fn === fn);
  if (role === "Authorized ZS Signatory")
    return docs.filter(
      (d) => d.zsSignatoryId === userId || !!d.zsSignature || PENDING_ZS.includes(d.status),
    );
  return docs;
}

export function can(role: Role, action: string, doc?: HarvDocument, userId?: string): boolean {
  const fn = fnForRole(role);
  const maker = role === "Legal Counsel" || role === "HR User";
  const reviewer = role === "Legal Reviewer" || role === "HR Reviewer";
  // Legal Counsel is the designated owner of external (client) sign-off for every
  // document, including HR paper that goes to an external counterparty.
  const clientSignOffOwner = role === "Legal Counsel" || maker;
  const sameFn = !doc || !fn || doc.fn === fn;
  const clientScope = !doc || role === "Legal Counsel" || sameFn;
  switch (action) {
    case "edit":
      return (
        maker &&
        sameFn &&
        !!doc &&
        !doc.locked &&
        ["Draft", "Returned for Changes", "Handoff Returned", "Ready for Review"].includes(
          doc.status,
        )
      );
    case "submitReview":
      return maker && sameFn && !!doc && ["Draft", "Returned for Changes"].includes(doc.status);
    case "review":
      return (
        reviewer &&
        sameFn &&
        !!doc &&
        IN_REVIEW.includes(doc.status) &&
        (!userId || doc.reviewerId === userId)
      );
    case "sign":
      return (
        role === "Authorized ZS Signatory" &&
        !!doc &&
        PENDING_ZS.includes(doc.status) &&
        (!userId || doc.zsSignatoryId === userId)
      );
    case "submitClient":
      return (
        (clientSignOffOwner || (!!doc && isTPA(doc) && role === "Data Office User")) &&
        clientScope &&
        !!doc &&
        hasProjectCode(doc) &&
        (isTPA(doc)
          ? !!doc.handoff && doc.status === "Ready for Client Sign-off"
          : ["ZS Signed", "Ready for Client Sign-off"].includes(doc.status))
      );
    case "uploadSigned":
      return (
        (clientSignOffOwner || (!!doc && isTPA(doc) && role === "Data Office User")) &&
        clientScope &&
        !!doc &&
        [
          "Submitted for Client Sign-off",
          "Awaiting Client-Signed Copy",
          "Client Sign-off Issue Identified",
        ].includes(doc.status)
      );
    case "verify":
      return (
        (reviewer || maker || role === "Data Office User" || role === "Data Office Reviewer") &&
        clientScope &&
        !!doc &&
        SIGNED_COPY.includes(doc.status)
      );
    case "handoff":
      return (
        maker &&
        clientScope &&
        !!doc &&
        publicationRouteOf(doc) === "Data Office" &&
        (isTPA(doc)
          ? !doc.handoff &&
            ["ZS Signed", "Ready for Client Sign-off", "Ready for Data Office Handoff"].includes(
              doc.status,
            )
          : ["Client Sign-off Verified", "Ready for Data Office Handoff"].includes(doc.status))
      );

    case "publishDirect":
      // Owning function publishes straight to the repository when the document
      // is configured for the direct route (no Data Office handoff).
      return (
        maker &&
        clientScope &&
        !!doc &&
        publicationRouteOf(doc) === "Direct" &&
        ["Client Sign-off Verified", "Ready for Data Office Handoff", "Ready to Publish"].includes(
          doc.status,
        )
      );
    case "renew":
      return (
        (maker || role === "Data Office User") &&
        !!doc &&
        (isExpired(doc) || isExpiringSoon(doc) || doc.status === "Expiring Soon")
      );
    case "configureRoute":
      return maker && sameFn && !!doc && lifecycleIndex(doc.status) < 7;
    case "manageTemplates":
      return maker || role === "Platform Administrator";
    case "publishRecord":
      return role === "Data Office User" || role === "Data Office Reviewer";
    case "resolveDuplicate":
      return role === "Data Office User" || role === "Data Office Reviewer";
    case "dataOffice":
      return role === "Data Office User";
    case "returnDataOffice":
      return role === "Data Office User" || role === "Data Office Reviewer";
    case "dataOfficeApprove":
      return role === "Data Office Reviewer";
    case "approveLink":
      return (
        !!doc?.linkage &&
        doc.linkage.approvalStatus === "Pending" &&
        ((doc.linkage.approvalRoute === "Data Office" && role === "Data Office Reviewer") ||
          (doc.linkage.approvalRoute === "Reviewer" &&
            reviewer &&
            (!userId || doc.linkage.approverId === userId)))
      );
    case "admin":
      return role === "Platform Administrator";
    default:
      return false;
  }
}

export const fmtDate = (v?: string) =>
  v
    ? new Date(v).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";

export const fmtDateTime = (v?: string) =>
  v
    ? new Date(v).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC",
      })
    : "—";
