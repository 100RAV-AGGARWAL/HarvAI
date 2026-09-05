import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AUDIT,
  DOCUMENTS,
  DUPLICATE_PAIRS,
  NOTIFICATIONS,
  REQUESTS,
  TEMPLATES,
  USERS,
} from "./data";
import type {
  AuditEvent,
  Comment,
  DocRequest,
  DocStatus,
  DocVersion,
  DuplicateOutcome,
  DuplicatePair,
  HarvDocument,
  Notification,
  Role,
  Template,
  User,
} from "./types";

let seq = 1000;
const uid = (p: string) => `${p}-${++seq}`;
const stamp = () => new Date().toISOString();

interface Ctx {
  users: User[];
  currentUser: User;
  role: Role;
  setUserById: (id: string) => void;
  documents: HarvDocument[];
  templates: Template[];
  requests: DocRequest[];
  audit: AuditEvent[];
  notifications: Notification[];
  getDoc: (id: string) => HarvDocument | undefined;
  userName: (id: string) => string;
  updateDoc: (id: string, patch: Partial<HarvDocument>) => void;
  transition: (
    id: string,
    status: DocStatus,
    opts?: { action?: string; comment?: string; version?: DocVersion; patch?: Partial<HarvDocument> },
  ) => void;
  addComment: (id: string, c: Omit<Comment, "id" | "at" | "author" | "role">) => void;
  logAudit: (e: Partial<AuditEvent> & { action: string }) => void;
  addDocument: (d: HarvDocument) => void;
  addRequest: (r: DocRequest) => void;
  updateRequest: (id: string, patch: Partial<DocRequest>, action?: string, comment?: string) => void;
  notify: (n: Omit<Notification, "id" | "at" | "read">) => void;
  markAllRead: () => void;
  addTemplate: (t: Template) => void;
  duplicates: DuplicatePair[];
  resolveDuplicate: (
    pairId: string,
    outcome: DuplicateOutcome,
    note: string,
    canonicalId?: string,
  ) => void;
}

const HarvCtx = createContext<Ctx | null>(null);

export function HarvProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState("u-anita");
  const [documents, setDocuments] = useState<HarvDocument[]>(DOCUMENTS);
  const [templates, setTemplates] = useState<Template[]>(TEMPLATES);
  const [requests, setRequests] = useState<DocRequest[]>(REQUESTS);
  const [audit, setAudit] = useState<AuditEvent[]>(AUDIT);
  const [notifications, setNotifications] = useState<Notification[]>(NOTIFICATIONS);
  const [duplicates, setDuplicates] = useState<DuplicatePair[]>(DUPLICATE_PAIRS);

  // Restore after mount so the initial client render stays deterministic.
  const hydrated = useRef(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("harvai-state");
      if (raw) {
        const s = JSON.parse(raw);
        if (s.userId) setUserId(s.userId);
        if (s.documents) setDocuments(s.documents);
        if (s.templates) setTemplates(s.templates);
        if (s.requests) setRequests(s.requests);
        if (s.audit) setAudit(s.audit);
        if (s.notifications) setNotifications(s.notifications);
        if (s.duplicates) setDuplicates(s.duplicates);
      }
    } catch {
      /* ignore corrupt demo state */
    }
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    try {
      localStorage.setItem(
        "harvai-state",
        JSON.stringify({ userId, documents, templates, requests, audit, notifications, duplicates }),
      );
    } catch {
      /* storage full or unavailable */
    }
  }, [userId, documents, templates, requests, audit, notifications, duplicates]);

  const currentUser = USERS.find((u) => u.id === userId)!;

  const userName = useCallback((id: string) => USERS.find((u) => u.id === id)?.name ?? "Unassigned", []);

  const logAudit = useCallback(
    (e: Partial<AuditEvent> & { action: string }) => {
      setAudit((prev) => [
        {
          id: uid("aud"),
          user: currentUser.name,
          role: currentUser.role,
          at: stamp(),
          session: `SES-${9000 + prev.length} · 10.42.11.${20 + (prev.length % 40)}`,
          ...e,
        } as AuditEvent,
        ...prev,
      ]);
    },
    [currentUser],
  );

  const notify = useCallback((n: Omit<Notification, "id" | "at" | "read">) => {
    setNotifications((prev) => [{ id: uid("n"), at: stamp(), read: false, ...n }, ...prev]);
  }, []);

  const updateDoc = useCallback((id: string, patch: Partial<HarvDocument>) => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...patch, updatedAt: stamp() } : d)),
    );
  }, []);

  const transition: Ctx["transition"] = useCallback(
    (id, status, opts = {}) => {
      setDocuments((prev) =>
        prev.map((d) => {
          if (d.id !== id) return d;
          return {
            ...d,
            ...opts.patch,
            status,
            updatedAt: stamp(),
            versions: opts.version ? [...d.versions, opts.version] : d.versions,
          };
        }),
      );
      const doc = documents.find((d) => d.id === id);
      logAudit({
        docId: id,
        action: opts.action ?? `Status changed to ${status}`,
        previous: doc?.status,
        next: status,
        comment: opts.comment,
        version: opts.version?.number ?? doc?.version,
      });
    },
    [documents, logAudit],
  );

  const addComment: Ctx["addComment"] = useCallback(
    (id, c) => {
      const comment: Comment = {
        id: uid("c"),
        at: stamp(),
        author: currentUser.name,
        role: currentUser.role,
        ...c,
      };
      setDocuments((prev) =>
        prev.map((d) => (d.id === id ? { ...d, comments: [...d.comments, comment] } : d)),
      );
      logAudit({ docId: id, action: "Comment added", comment: c.body });
    },
    [currentUser, logAudit],
  );

  const value: Ctx = useMemo(
    () => ({
      users: USERS,
      currentUser,
      role: currentUser.role,
      setUserById: setUserId,
      documents,
      templates,
      requests,
      audit,
      notifications,
      getDoc: (id) => documents.find((d) => d.id === id),
      userName,
      updateDoc,
      transition,
      addComment,
      logAudit,
      addDocument: (d) => setDocuments((prev) => [d, ...prev]),
      addRequest: (r) => setRequests((prev) => [r, ...prev]),
      updateRequest: (id, patch, action, comment) => {
        setRequests((prev) =>
          prev.map((r) =>
            r.id === id
              ? {
                  ...r,
                  ...patch,
                  history: action
                    ? [...r.history, { at: stamp().slice(0, 10), by: currentUser.name, action, comment }]
                    : r.history,
                }
              : r,
          ),
        );
        if (action) logAudit({ requestId: id, action, comment });
      },
      notify,
      markAllRead: () => setNotifications((prev) => prev.map((n) => ({ ...n, read: true }))),
      addTemplate: (t) => setTemplates((prev) => [t, ...prev]),
      duplicates,
      resolveDuplicate: (pairId, outcome, note, canonicalId) => {
        const pair = duplicates.find((p) => p.id === pairId);
        setDuplicates((prev) =>
          prev.map((p) =>
            p.id === pairId
              ? { ...p, resolution: { outcome, by: currentUser.name, at: stamp(), note, canonicalId } }
              : p,
          ),
        );
        if (!pair) return;
        if (outcome === "merged" && canonicalId) {
          const supersededId = pair.candidateId === canonicalId ? pair.existingId : pair.candidateId;
          setDocuments((prev) =>
            prev.map((d) => {
              if (d.id === canonicalId) return { ...d, canonical: true, updatedAt: stamp() };
              if (d.id === supersededId)
                return { ...d, canonical: false, status: "Superseded" as DocStatus, locked: true, updatedAt: stamp() };
              return d;
            }),
          );
        }
        logAudit({
          docId: pair.candidateId,
          action: `Duplicate ${outcome} (${pair.candidateId} ↔ ${pair.existingId})`,
          comment: note,
        });
      },
    }),
    [currentUser, documents, templates, requests, audit, notifications, duplicates, userName, updateDoc, transition, addComment, logAudit, notify],
  );

  return <HarvCtx.Provider value={value}>{children}</HarvCtx.Provider>;
}

export function useHarv() {
  const ctx = useContext(HarvCtx);
  if (!ctx) throw new Error("useHarv must be used inside HarvProvider");
  return ctx;
}

export const newVersion = (
  number: string,
  label: string,
  createdBy: string,
  status: string,
  extra: Partial<DocVersion> = {},
): DocVersion => ({
  id: uid("v"),
  number,
  label,
  file: `${label.replace(/\s+/g, "_")}.docx`,
  createdBy,
  createdAt: stamp().slice(0, 10),
  status,
  ...extra,
});

export const nextId = uid;
