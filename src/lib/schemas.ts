import { z } from "zod";

/* ------------------------------------------------------------------ */
/*  Shared vocabularies                                                */
/* ------------------------------------------------------------------ */

export const FINDING_STATUSES = ["confirmed", "unclear", "missing", "suggested"] as const;
export const findingStatusSchema = z.enum(FINDING_STATUSES);
export type FindingStatus = z.infer<typeof findingStatusSchema>;

export const DIMENSIONS = ["functionality", "design", "content", "timeline", "responsibilities", "technical"] as const;
export const dimensionSchema = z.enum(DIMENSIONS);
export type Dimension = z.infer<typeof dimensionSchema>;

export const PRIORITIES = ["high", "medium", "low"] as const;
export const prioritySchema = z.enum(PRIORITIES);
export type Priority = z.infer<typeof prioritySchema>;

export const PROJECT_TYPES = ["website", "ecommerce", "mobile_app", "logo_branding", "other"] as const;
export const projectTypeSchema = z.enum(PROJECT_TYPES);
export type ProjectType = z.infer<typeof projectTypeSchema>;

/** Checklist keys: the decisions every brief needs, grouped by dimension. */
export const CHECKLIST_KEYS = [
  "deliverable",
  "quantity",
  "features",
  "visual_style",
  "brand_assets",
  "deadline",
  "revisions",
  "content_provider",
  "content_assets",
  "approval",
  "handover",
  "platform",
  "hosting",
] as const;
export const checklistKeySchema = z.enum(CHECKLIST_KEYS);
export type ChecklistKey = z.infer<typeof checklistKeySchema>;

/* ------------------------------------------------------------------ */
/*  What the model is allowed to return (validated with Zod)           */
/* ------------------------------------------------------------------ */

export const modelFindingSchema = z.object({
  title: z.string().trim().min(2).max(120),
  status: findingStatusSchema,
  dimension: dimensionSchema,
  checklistKey: checklistKeySchema.nullable().optional(),
  isDeliverable: z.boolean().optional().default(false),
  priority: prioritySchema.optional().default("medium"),
  quote: z.string().max(400).nullable().optional(),
  explanation: z.string().trim().min(2).max(600),
  clarificationQuestion: z.string().max(300).nullable().optional(),
});
export type ModelFinding = z.infer<typeof modelFindingSchema>;

export const modelVagueTermSchema = z.object({
  phrase: z.string().trim().min(2).max(80),
  dimension: dimensionSchema,
  reason: z.string().trim().min(2).max(300),
  suggestion: z.string().trim().min(2).max(300),
});
export type ModelVagueTerm = z.infer<typeof modelVagueTermSchema>;

export const modelAnalysisSchema = z.object({
  summary: z.string().trim().min(2).max(600),
  findings: z.array(modelFindingSchema).min(1).max(40),
  vagueTerms: z.array(modelVagueTermSchema).max(30).optional().default([]),
});
export type ModelAnalysis = z.infer<typeof modelAnalysisSchema>;

export const modelAnswerSchema = z.object({
  verdict: z.enum(["clear", "ambiguous", "unrelated"]),
  quote: z.string().max(400).nullable().optional(),
  resolvedValue: z.string().max(300).nullable().optional(),
  proposedStatus: z.enum(["confirmed", "unclear"]).nullable().optional(),
  explanation: z.string().trim().min(2).max(500),
});
export type ModelAnswer = z.infer<typeof modelAnswerSchema>;

/* ------------------------------------------------------------------ */
/*  Stored application data                                            */
/* ------------------------------------------------------------------ */

export type EvidenceSource = "request" | "answer";
export type MatchType = "exact" | "normalized" | "case_insensitive";

export interface Evidence {
  quote: string; // the exact text as it appears in the source
  start: number; // offset in the source (original request or answer text)
  end: number;
  source: EvidenceSource;
  answerId?: string;
  matchType: MatchType;
  occurrences: number; // how many times the phrase appears in the source
}

export type Verification = "verified" | "unverified" | "not_applicable";

export interface Finding {
  id: string;
  title: string;
  status: FindingStatus;
  dimension: Dimension;
  checklistKey: ChecklistKey | null;
  isDeliverable: boolean;
  priority: Priority;
  explanation: string;
  clarificationQuestion: string | null;
  evidence: Evidence[];
  verification: Verification;
  /** The quote the model proposed but the Quote Guard rejected, kept for review. */
  rejectedQuote?: string | null;
  origin: "ai" | "checklist" | "user";
  userEdited?: boolean;
  /** Short restatement of a client answer that resolved this finding. */
  resolvedValue?: string | null;
}

export interface VagueFlag {
  id: string;
  phrase: string; // exact text in the source
  start: number;
  end: number;
  dimension: Dimension;
  reason: string;
  suggestion: string;
  detectedBy: "rule" | "ai" | "rule+ai";
  state: "flagged" | "dismissed" | "resolved";
  findingId: string | null;
}

export interface MaskedItem {
  kind: "email" | "phone";
  token: string;
  start: number; // offsets in the ORIGINAL text
  end: number;
}

export interface Analysis {
  id: string;
  createdAt: string;
  model: string;
  /** "rules" when Gemini was unavailable and BriefReady's built-in rules made a labelled draft instead. Missing means AI. */
  engine?: "ai" | "rules";
  /** Why the rule-based draft was used (the AI error message), shown to the user. */
  engineNote?: string;
  summary: string;
  maskApplied: boolean;
  maskedItems: MaskedItem[];
  findings: Finding[];
  vagueFlags: VagueFlag[];
  guard: { proposed: number; verified: number; rejected: number };
  /** Findings the freelancer rejected as wrong or not applicable. Out of scoring and the brief; restorable. */
  rejectedFindings?: Array<Finding & { rejectedAt: string; rejectReason: string | null }>;
}

export type QuestionStatus = "awaiting" | "answered" | "resolved";

export interface ClientAnswer {
  id: string;
  questionId: string;
  text: string;
  createdAt: string;
  review: {
    state: "pending" | "clear" | "ambiguous" | "unrelated" | "manual";
    explanation: string;
    evidence: Evidence | null;
    proposedStatus: "confirmed" | "unclear" | null;
    resolvedValue: string | null;
    appliedAt: string | null;
    /** Set when the freelancer rejects the proposed change; the scope stays as it was. */
    rejectedAt?: string | null;
  };
}

/** One approve/reject decision on a proposed scope change, kept as an audit trail. */
export interface Decision {
  id: string;
  at: string;
  answerId: string;
  questionId: string;
  findingId: string | null;
  title: string;
  before: { status: FindingStatus | null; value: string | null };
  proposed: { status: "confirmed" | "unclear" | null; value: string | null };
  outcome: "approved" | "rejected";
  note: string | null;
}

export interface Question {
  id: string;
  text: string;
  findingId: string | null;
  dimension: Dimension;
  priority: Priority;
  status: QuestionStatus;
  createdAt: string;
  origin: "generated" | "manual";
  /** When the freelancer marked it as sent. BriefReady does not send messages itself. */
  sentAt?: string | null;
}

export interface HistoryEntry {
  id: string;
  at: string;
  kind:
    | "project_created"
    | "analysis_run"
    | "finding_edited"
    | "vague_corrected"
    | "question_added"
    | "question_edited"
    | "question_deleted"
    | "answer_recorded"
    | "answer_applied"
    | "question_resolved"
    | "brief_generated"
    | "brief_saved"
    | "question_sent"
    | "question_reopened"
    | "answer_rejected"
    | "project_renamed"
    | "drift_checked";
  message: string;
}

export interface Brief {
  doc: unknown; // Tiptap JSON document
  generatedAt: string;
  savedAt: string | null;
  editedByUser: boolean;
  basedOnRevision: number;
}

export interface Project {
  id: string;
  name: string;
  projectType: ProjectType;
  createdAt: string;
  updatedAt: string;
  isSample: boolean;
  request: { original: string; maskEnabled: boolean };
  analysis: Analysis | null;
  /** Increments whenever findings change, so the brief knows it is out of date. */
  revision: number;
  brief: Brief | null;
  questions: Question[];
  answers: ClientAnswer[];
  /** Approve/reject trail for proposed scope changes (added in v1.1; older projects load with []). */
  decisions?: Decision[];
  /** Scope Drift checks of later client messages, newest first. They never change the agreed scope by themselves. */
  driftChecks?: DriftCheck[];
  history: HistoryEntry[];
}

/* ------------------------------------------------------------------ */
/*  API contracts                                                      */
/* ------------------------------------------------------------------ */

export const analyzeRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(15, "The request is too short to analyse. Paste the full client message.")
    .max(6000, "The request is too long. Keep it under 6,000 characters."),
  projectType: projectTypeSchema.default("website"),
  maskEnabled: z.boolean().default(true),
});
export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;

export const answerRequestSchema = z.object({
  question: z.string().trim().min(3).max(400),
  findingTitle: z.string().trim().max(200).optional().default(""),
  findingStatus: findingStatusSchema.optional(),
  answer: z.string().trim().min(1, "Paste the client's reply first.").max(3000),
  maskEnabled: z.boolean().default(true),
});
export type AnswerRequest = z.infer<typeof answerRequestSchema>;

/* ---- Scope Drift Detector ---- */

/** How a point in a later client message relates to the agreed scope. */
export const driftKindSchema = z.enum(["new", "change", "answers", "in_scope", "unclear"]);
export type DriftKind = z.infer<typeof driftKindSchema>;

/** What the model may return for a drift check (validated before use; quotes are checked by Quote Guard). */
export const modelDriftSchema = z.object({
  summary: z.string().trim().min(2).max(500),
  items: z.array(z.object({
    title: z.string().trim().min(2).max(120),
    kind: driftKindSchema,
    quote: z.string().max(400),
    relatedScopeId: z.string().max(40).nullable().optional(),
    explanation: z.string().trim().min(2).max(500),
    question: z.string().max(300).nullable().optional(),
  })).max(30),
});
export type ModelDrift = z.infer<typeof modelDriftSchema>;

export const driftRequestSchema = z.object({
  message: z.string().trim().min(10, "Paste the client's new message first.").max(6000, "Keep the message under 6,000 characters."),
  projectType: projectTypeSchema.default("website"),
  maskEnabled: z.boolean().default(true),
  /** The project's current scope: what is agreed (confirmed) and what is still open (unclear or missing). */
  scope: z.array(z.object({
    id: z.string().max(40),
    title: z.string().max(200),
    status: z.enum(["confirmed", "unclear", "missing"]),
    checklistKey: checklistKeySchema.nullable().optional(),
    quote: z.string().max(400).nullable().optional(),
  })).max(80),
});
export type DriftRequest = z.infer<typeof driftRequestSchema>;

export interface DriftItem {
  id: string;
  title: string;
  kind: DriftKind;
  /** the client's exact words in the new message (always verified) */
  evidence: Evidence;
  /** the agreed or open scope item this point affects, if any */
  related: { id: string; title: string; status: "confirmed" | "unclear" | "missing"; quote: string | null } | null;
  explanation: string;
  question: string | null;
}

export interface DriftCheck {
  id: string;
  createdAt: string;
  message: string;
  maskApplied: boolean;
  /** "rules" when Gemini was unavailable and the built-in rules made a labelled check instead */
  engine: "ai" | "rules";
  engineNote?: string;
  model: string;
  summary: string;
  items: DriftItem[];
  guard: { proposed: number; verified: number; rejected: number };
}

export type ApiErrorCode =
  | "invalid_input"
  | "not_configured"
  | "timeout"
  | "rate_limited"
  | "auth_failed"
  | "unauthorized"
  | "auth_unavailable"
  | "provider_error"
  | "malformed_output"
  | "empty_output"
  | "no_verified_evidence";

export interface ApiError {
  code: ApiErrorCode;
  message: string;
  retryable: boolean;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };
