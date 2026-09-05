import type { Role } from "./types";
import {
  LayoutDashboard,
  FilePlus2,
  FileText,
  Inbox,
  ClipboardCheck,
  PenTool,
  Send,
  FileSearch,
  PackageCheck,
  Library,
  Search,
  ShieldCheck,
  Database,
  GitBranch,
  Copy,
  Crown,
  BarChart3,
  History,
  Users,
  Settings2,
  ListChecks,
  AlertTriangle,
  BookOpen,
  Building2,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  to: string;
  search?: Record<string, string>;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const q = (queue: string) => ({ queue });

const creatorNav = (fn: "Legal" | "HR"): NavGroup[] => [
  {
    label: "Overview",
    items: [{ label: "Dashboard", to: "/", icon: LayoutDashboard }],
  },
  {
    label: "Create",
    items: [
      { label: `Create ${fn} Document`, to: "/create", icon: FilePlus2 },
      { label: "Intake Queue", to: "/documents", search: q("intake"), icon: Inbox },
      { label: "My Drafts", to: "/documents", search: q("drafts"), icon: FileText },
    ],
  },
  {
    label: "Workflow",
    items: [
      {
        label: "Review in Progress",
        to: "/documents",
        search: q("in-review"),
        icon: ClipboardCheck,
      },
      { label: "Returned Documents", to: "/documents", search: q("returned"), icon: AlertTriangle },
      { label: "Pending ZS Sign-off", to: "/documents", search: q("pending-zs"), icon: PenTool },
      {
        label: "External Sign-off",
        to: "/documents",
        search: q("client-signoff"),
        icon: Send,
      },
      { label: "Signed-Copy Review", to: "/documents", search: q("signed-copy"), icon: FileSearch },
      {
        label: "Ready for Handoff",
        to: "/documents",
        search: q("ready-handoff"),
        icon: PackageCheck,
      },
      { label: "Handed Off Documents", to: "/documents", search: q("handed-off"), icon: Database },
    ],
  },
  {
    label: "Knowledge",
    items: [
      { label: `${fn} Templates`, to: "/templates", icon: Library },
      { label: "Repository Search", to: "/search", icon: Search },
    ],
  },
];

const reviewerNav = (fn: "Legal" | "HR"): NavGroup[] => [
  { label: "Overview", items: [{ label: "Dashboard", to: "/", icon: LayoutDashboard }] },
  {
    label: "Review",
    items: [
      { label: "Review Queue", to: "/documents", search: q("review-queue"), icon: ClipboardCheck },
      { label: "Returned Documents", to: "/documents", search: q("returned"), icon: AlertTriangle },
      { label: "Approved Documents", to: "/documents", search: q("approved"), icon: ShieldCheck },
      { label: "Pending ZS Sign-off", to: "/documents", search: q("pending-zs"), icon: PenTool },
      {
        label: "Signed-Copy Reviews",
        to: "/documents",
        search: q("signed-copy"),
        icon: FileSearch,
      },
      { label: "Escalations", to: "/documents", search: q("escalated"), icon: AlertTriangle },
    ],
  },
  {
    label: "Knowledge",
    items: [
      { label: `${fn} Templates`, to: "/templates", icon: Library },
      { label: "Repository Search", to: "/search", icon: Search },
    ],
  },
];

const BASE_NAV: Record<Role, NavGroup[]> = {
  "Legal Counsel": creatorNav("Legal"),
  "HR User": creatorNav("HR"),
  "Legal Reviewer": reviewerNav("Legal"),
  "HR Reviewer": reviewerNav("HR"),
  "General User": [
    { label: "Overview", items: [{ label: "Dashboard", to: "/", icon: LayoutDashboard }] },
    {
      label: "Requests",
      items: [
        { label: "Raise Request", to: "/requests/new", icon: FilePlus2 },
        { label: "My Requests", to: "/requests", search: q("mine"), icon: ListChecks },
        { label: "Returned Requests", to: "/requests", search: q("returned"), icon: AlertTriangle },
        { label: "Completed Requests", to: "/requests", search: q("completed"), icon: ShieldCheck },
      ],
    },
    { label: "Knowledge", items: [{ label: "Repository Search", to: "/search", icon: Search }] },
  ],
  "General User Reviewer": [
    { label: "Overview", items: [{ label: "Dashboard", to: "/", icon: LayoutDashboard }] },
    {
      label: "Requests",
      items: [
        { label: "Request Queue", to: "/requests", search: q("queue"), icon: Inbox },
        { label: "Returned Requests", to: "/requests", search: q("returned"), icon: AlertTriangle },
        { label: "Routed Requests", to: "/requests", search: q("routed"), icon: Send },
      ],
    },
    { label: "Knowledge", items: [{ label: "Repository Search", to: "/search", icon: Search }] },
  ],
  "Authorized ZS Signatory": [
    { label: "Overview", items: [{ label: "Dashboard", to: "/", icon: LayoutDashboard }] },
    {
      label: "Signing",
      items: [
        { label: "Signature Queue", to: "/documents", search: q("pending-zs"), icon: PenTool },
        { label: "Signed by Me", to: "/documents", search: q("zs-signed"), icon: ShieldCheck },
      ],
    },
    { label: "Knowledge", items: [{ label: "Repository Search", to: "/search", icon: Search }] },
  ],
  "Data Office User": [
    { label: "Overview", items: [{ label: "Dashboard", to: "/", icon: LayoutDashboard }] },
    {
      label: "Intake",
      items: [
        { label: "Handoff Inbox", to: "/data-office/inbox", search: q("new"), icon: Inbox },
        {
          label: "Data Office Records",
          to: "/data-office/inbox",
          search: q("records"),
          icon: Database,
        },
        {
          label: "Metadata Completion",
          to: "/data-office/inbox",
          search: q("metadata"),
          icon: ListChecks,
        },
        {
          label: "Validation Queue",
          to: "/data-office/inbox",
          search: q("validation"),
          icon: ShieldCheck,
        },
      ],
    },
    {
      label: "Governance",
      items: [
        { label: "Duplicate Resolution", to: "/data-office/duplicates", icon: Copy },
        { label: "Expiry & Renewals", to: "/lifecycle/renewals", icon: History },
        { label: "Version Management", to: "/data-office/versions", icon: GitBranch },
        { label: "Canonical Review", to: "/data-office/canonical", icon: Crown },
      ],
    },
    {
      label: "Repository",
      items: [
        { label: "Repository", to: "/repository", icon: Building2 },
        { label: "Search and Insights", to: "/search", icon: Search },
        { label: "Reports", to: "/reports", icon: BarChart3 },
        { label: "Audit History", to: "/audit", icon: History },
      ],
    },
  ],
  "Data Office Reviewer": [
    { label: "Overview", items: [{ label: "Dashboard", to: "/", icon: LayoutDashboard }] },
    {
      label: "Review",
      items: [
        { label: "Handoff Inbox", to: "/data-office/inbox", search: q("new"), icon: Inbox },
        {
          label: "Data Office Records",
          to: "/data-office/inbox",
          search: q("records"),
          icon: Database,
        },
        { label: "Pending Approvals", to: "/data-office/canonical", icon: Crown },
        { label: "Duplicate Merges", to: "/data-office/duplicates", icon: Copy },
        { label: "Version Review", to: "/data-office/versions", icon: GitBranch },
        { label: "Repository", to: "/repository", icon: Building2 },
      ],
    },
    {
      label: "Oversight",
      items: [
        { label: "Reports", to: "/reports", icon: BarChart3 },
        { label: "Audit History", to: "/audit", icon: History },
      ],
    },
  ],
  "Leadership / Audit": [
    {
      label: "Overview",
      items: [{ label: "Executive Dashboard", to: "/", icon: LayoutDashboard }],
    },
    {
      label: "Insight",
      items: [
        { label: "Operational Metrics", to: "/reports", icon: BarChart3 },
        { label: "Repository Quality", to: "/reports", search: q("quality"), icon: Building2 },
        { label: "Approval Metrics", to: "/reports", search: q("approvals"), icon: ClipboardCheck },
        { label: "Audit Reports", to: "/audit", icon: History },
        { label: "Repository Search", to: "/search", icon: Search },
      ],
    },
  ],
  "Platform Administrator": [
    { label: "Overview", items: [{ label: "Dashboard", to: "/", icon: LayoutDashboard }] },
    {
      label: "Access",
      items: [
        { label: "Users", to: "/admin", search: { tab: "users" }, icon: Users },
        { label: "Roles", to: "/admin", search: { tab: "roles" }, icon: ShieldCheck },
        { label: "Reviewer Mapping", to: "/admin", search: { tab: "mapping" }, icon: GitBranch },
        {
          label: "Signatory Permissions",
          to: "/admin",
          search: { tab: "signatory" },
          icon: PenTool,
        },
      ],
    },
    {
      label: "Configuration",
      items: [
        { label: "Document Types", to: "/admin", search: { tab: "doctypes" }, icon: FileText },
        { label: "Templates", to: "/templates", icon: Library },
        { label: "Add Template", to: "/templates/new", icon: Library },
        { label: "Expiry & Renewals", to: "/lifecycle/renewals", icon: History },
        {
          label: "Metadata Configuration",
          to: "/admin",
          search: { tab: "metadata" },
          icon: ListChecks,
        },
        {
          label: "Workflow Configuration",
          to: "/admin",
          search: { tab: "workflow" },
          icon: Settings2,
        },
        { label: "Reference Data", to: "/admin", search: { tab: "reference" }, icon: BookOpen },
        { label: "Audit Configuration", to: "/admin", search: { tab: "audit" }, icon: History },
      ],
    },
  ],
};

/** Template authoring is open to every persona, so every sidebar exposes it. */
const withTemplateAuthoring = (groups: NavGroup[]): NavGroup[] => {
  const hasNew = groups.some((g) => g.items.some((i) => i.to === "/templates/new"));
  if (hasNew) return groups;
  const target = groups.find((g) => g.items.some((i) => i.to === "/templates"));
  if (target)
    return groups.map((g) =>
      g === target
        ? {
            ...g,
            items: [...g.items, { label: "Add Template", to: "/templates/new", icon: Library }],
          }
        : g,
    );
  return [
    ...groups,
    {
      label: "Templates",
      items: [
        { label: "Template Library", to: "/templates", icon: Library },
        { label: "Add Template", to: "/templates/new", icon: Library },
      ],
    },
  ];
};

export const NAV: Record<Role, NavGroup[]> = Object.fromEntries(
  (Object.entries(BASE_NAV) as [Role, NavGroup[]][]).map(([role, groups]) => [
    role,
    withTemplateAuthoring(groups),
  ]),
) as Record<Role, NavGroup[]>;

export const ROLE_GROUPS: { label: string; roles: Role[] }[] = [
  { label: "Legal", roles: ["Legal Counsel", "Legal Reviewer"] },
  { label: "HR", roles: ["HR User", "HR Reviewer"] },
  { label: "Business", roles: ["General User", "General User Reviewer"] },
  { label: "Signing", roles: ["Authorized ZS Signatory"] },
  { label: "Data Office", roles: ["Data Office User", "Data Office Reviewer"] },
  { label: "Oversight", roles: ["Leadership / Audit", "Platform Administrator"] },
];
