export type Role =
  | "Legal Counsel"
  | "Legal Reviewer"
  | "HR User"
  | "HR Reviewer"
  | "General User"
  | "General User Reviewer"
  | "Authorized ZS Signatory"
  | "Data Office User"
  | "Data Office Reviewer"
  | "Leadership / Audit"
  | "Platform Administrator";

export type BusinessFunction = "Legal" | "HR";

/** How a document reaches the repository once external sign-off is verified. */
export type PublicationRoute = "Data Office" | "Direct";

export type DuplicateOutcome = "merged" | "linked" | "dismissed";

export interface DuplicatePair {
  id: string;
  /** The newer record under review. */
  candidateId: string;
  /** The existing repository record it may duplicate. */
  existingId: string;
  similarity: number;
  matching: string[];
  detectedAt: string;
  resolution?: {
    outcome: DuplicateOutcome;
    by: string;
    at: string;
    note: string;
    canonicalId?: string;
  };
}

export interface User {
  id: string;
  name: string;
  role: Role;
  title: string;
  email: string;
  signatory?: boolean;
  initials: string;
}

export type DocStatus =
  | "Draft"
  | "Ready for Review"
  | "Under Review"
  | "Returned for Changes"
  | "Rejected"
  | "Escalated"
  | "Approved for ZS Sign-off"
  | "Pending ZS Sign-off"
  | "ZS Signed"
  | "Ready for Client Sign-off"
  | "Submitted for Client Sign-off"
  | "Awaiting Client-Signed Copy"
  | "Client-Signed Copy Uploaded"
  | "Client Sign-off Review"
  | "Client Sign-off Verified"
  | "Client Sign-off Issue Identified"
  | "Ready for Data Office Handoff"
  | "Handed Off to Data Office"
  | "Handoff Returned"
  | "Metadata Completion in Progress"
  | "Data Office Validation"
  | "Duplicate Review"
  | "Version Review"
  | "Pending Data Office Approval"
  | "Ready to Publish"
  | "Published"
  | "Canonical"
  | "Superseded"
  | "Archived"
  | "Expiring Soon"
  | "Expired"
  | "Renewal Initiated"
  | "Renewal in Progress"
  | "Renewed"
  | "Pending Link Approval"
  | "Linked Record";

export interface RecordLinkage {
  id: string;
  sourceDocumentId: string;
  requestedAt: string;
  requestedBy: string;
  approvalRoute: "Data Office" | "Reviewer";
  approvalStatus: "Pending" | "Approved" | "Rejected";
  approverId?: string;
  approvedAt?: string;
  approvedBy?: string;
  note?: string;
}

export type RequestStatus =
  | "Request Draft"
  | "Request Submitted"
  | "Request Under Review"
  | "Request Returned"
  | "Request Routed"
  | "Request Rejected";

export interface Comment {
  id: string;
  author: string;
  role: Role;
  at: string;
  body: string;
  kind: "general" | "inline" | "review" | "signing" | "verification";
  anchor?: string;
  resolved?: boolean;
}

export interface AuditEvent {
  id: string;
  docId?: string;
  requestId?: string;
  action: string;
  user: string;
  role: Role;
  at: string;
  previous?: string;
  next?: string;
  comment?: string;
  version?: string;
  session: string;
}

export interface DocVersion {
  id: string;
  number: string;
  label: string;
  file: string;
  createdBy: string;
  createdAt: string;
  status: string;
  approval?: string;
  signature?: string;
  comment?: string;
  superseded?: boolean;
}

export interface Signature {
  name: string;
  title: string;
  date: string;
  comment?: string;
  method: "typed" | "drawn" | "saved" | "external";
}

export interface Placeholder {
  key: string;
  mappedTo: string;
  value: string;
}

export interface Template {
  id: string;
  name: string;
  client: string;
  project: string;
  projectCode: string;
  docType: string;
  fn: BusinessFunction;
  jurisdiction: string;
  version: string;
  owner: string;
  reviewer: string;
  effectiveDate: string;
  expirationDate: string;
  status: "Approved" | "Active" | "Draft" | "Expired" | "Restricted" | "Under Review";
  confidentiality: string;
  reuseScope: string;
  tags: string[];
  updatedAt: string;
  lastUsed: string;
  placeholders: string[];
  sections: { heading: string; body: string }[];
}

export interface DocSection {
  id: string;
  heading: string;
  body: string;
  tracked?: boolean;
}

export interface AISuggestion {
  id: string;
  title: string;
  body: string;
  source: string;
  confidence: number;
  reason: string;
  kind: "clause" | "rewrite" | "missing" | "risk" | "deviation";
  state: "open" | "accepted" | "rejected";
}

export interface RecordForm {
  recordTitle?: string;
  repositoryDocType?: string;
  recordCategory?: string;
  recordStatus?: string;
  finalStatus?: string;
  signedStatus?: string;
  canonicalEligibility?: string;
  partner?: string;
  vendor?: string;
  projectAliases?: string;
  dataOfficeOwner?: string;
  confidentiality?: string;
  accessGroup?: string;
  restrictedUsers?: string;
  retentionClass?: string;
  retentionPeriod?: string;
  legalHold?: string;
  archiveDate?: string;
  executionDate?: string;
  renewalDate?: string;
  terminationDate?: string;
  publicationDate?: string;
  versionNumber?: string;
  previousVersion?: string;
  signedVersion?: string;
  supersededRecord?: string;
  parentAgreement?: string;
  relatedDocuments?: string;
  notes?: string;
}

export interface HarvDocument {
  id: string;
  title: string;
  docType: string;
  fn: BusinessFunction;
  client: string;
  project: string;
  projectCode: string;
  counterparty: string;
  ownerId: string;
  reviewerId: string;
  zsSignatoryId: string;
  clientSignatory: string;
  status: DocStatus;
  version: string;
  jurisdiction: string;
  effectiveDate: string;
  expirationDate: string;
  confidentiality: string;
  commercialValue: string;
  purpose: string;
  /** Dataset covered by the agreement; used with purpose/template to identify reusable records. */
  dataSet?: string;
  templateId: string;
  risk: "Low" | "Medium" | "High";
  dueDate: string;
  createdAt: string;
  updatedAt: string;
  locked: boolean;
  canonical: boolean;
  sections: DocSection[];
  comments: Comment[];
  versions: DocVersion[];
  suggestions: AISuggestion[];
  zsSignature?: Signature;
  clientSignature?: Signature;
  clientCopy?: {
    fileName: string;
    format: "PDF" | "DOCX";
    receivedOn: string;
    uploadedBy: string;
    content?: string;
    contentEncoding?: "text" | "base64";
    mimeType?: string;
    size?: number;
    comments?: string;
    version: string;
    reuploadReason?: string;
  };
  externalDispatch?: {
    to: string[];
    cc: string[];
    subject: string;
    body: string;
    sentAt: string;
    sentBy: string;
    attachment?: { fileName: string; contentBase64: string };
  };
  verification?: {
    outcome: "Okay" | "Difference Flagged" | "Re-upload Requested" | "Rejected";
    by: string;
    at: string;
    notes: string;
  };
  handoff?: { id: string; at: string; by: string; assignee?: string };
  record?: RecordForm;
  published?: boolean;
  metadataCompleteness: number;
  /** Governed publication route: full Data Office handoff, or direct publication by the owning function. */
  publicationRoute?: PublicationRoute;
  publication?: {
    by: string;
    at: string;
    route: PublicationRoute;
    comment?: string;
  };
  /** Renewal lineage */
  renewalOf?: string;
  renewedBy?: string;
  renewalNotes?: string;
  /** A project-specific branch that reuses the executed source agreement. */
  linkage?: RecordLinkage;
  /** Project codes currently governed by this executed record. */
  linkedProjectCodes?: string[];
}

export interface DocRequest {
  id: string;
  title: string;
  fn: BusinessFunction;
  docType: string;
  purpose: string;
  client: string;
  project: string;
  projectCode: string;
  counterparty: string;
  neededBy: string;
  urgency: "Standard" | "High" | "Critical";
  files: string[];
  comments: string;
  requesterId: string;
  reviewerId: string;
  status: RequestStatus;
  createdAt: string;
  routedTo?: BusinessFunction;
  history: { at: string; by: string; action: string; comment?: string }[];
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  at: string;
  roles: Role[];
  link: string;
  read: boolean;
  tone: "info" | "warning" | "success" | "danger";
}

export interface RepoCandidate {
  id: string;
  title: string;
  client: string;
  project: string;
  aliases: string;
  docType: string;
  parties: string;
  effectiveDate: string;
  executionDate: string;
  version: string;
  signedStatus: string;
  canonical: boolean;
  similarity: number;
  matching: string[];
}
