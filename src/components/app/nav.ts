import { ClipboardList, FileSearch, FileText, FolderKanban, LayoutDashboard, ListChecks, MessagesSquare, Plus, Radar, Repeat2, ShieldCheck, TextSearch, Coins, type LucideIcon, Gauge, GitCompareArrows, Users } from "lucide-react";

export type NavItem = {
  label: string;
  Icon: LucideIcon;
  /** Fixed route, or a project segment resolved against the active project. */
  href?: string;
  seg?: string;
  /** Where to go when no project exists yet. */
  fallback?: string;
  description: string;
};

export const NAV_GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Workspace",
    items: [
      { label: "Your Studio", Icon: LayoutDashboard, href: "/app", description: "Start an analysis and continue your projects" },
      { label: "Projects", Icon: FolderKanban, href: "/app/projects", description: "Every analysed request" },
      { label: "New Analysis", Icon: Plus, href: "/app/new", description: "Analyse a client request" },
    ],
  },
  {
    label: "Analysis",
    items: [
      { label: "Request Analyzer", Icon: ClipboardList, seg: "", fallback: "/app/new", description: "The request and its analysis" },
      { label: "Evidence Lens", Icon: FileSearch, seg: "evidence", description: "Findings traced to the client's words" },
      { label: "Vague-Term Flags", Icon: TextSearch, seg: "vague", description: "Words that need a concrete meaning" },
    ],
  },
  {
    label: "Scope",
    items: [
      { label: "Scope X-Ray", Icon: Radar, seg: "xray", description: "Clarity across six dimensions" },
      { label: "Cost Risk Flags", Icon: Coins, seg: "risks", description: "What to settle before you quote" },
      { label: "Brief Editor", Icon: FileText, seg: "brief", description: "The client-ready brief" },
    ],
  },
  {
    label: "Client decisions",
    items: [
      { label: "Client Questions", Icon: ListChecks, seg: "questions", description: "Questions and the client message" },
      { label: "Decision Room", Icon: MessagesSquare, seg: "decisions", description: "Track every decision" },
      { label: "Answer Loop", Icon: Repeat2, seg: "answers", description: "How replies become evidence" },
      { label: "Scope Drift", Icon: GitCompareArrows, seg: "drift", description: "Spot new work in later client messages" },
    ],
  },
  {
    label: "Settings",
    items: [
      { label: "Data & Privacy", Icon: ShieldCheck, href: "/app/settings", description: "Privacy Mask and your data" },
      { label: "Accuracy", Icon: Gauge, href: "/app/accuracy", description: "Measured results on labelled test requests" },
      { label: "User testing", Icon: Users, href: "/app/testing", description: "Timed sessions with real freelancers" },
    ],
  },
];

/** Every project screen, used for titles and breadcrumbs. */
export const PROJECT_SEGMENTS: Record<string, string> = {
  "": "Request Analyzer",
  evidence: "Evidence Lens",
  vague: "Vague-Term Flags",
  xray: "Scope X-Ray",
  risks: "Cost Risk Flags",
  brief: "Brief Editor",
  questions: "Client Questions",
  decisions: "Decision Room",
  answers: "Answer Loop",
  drift: "Scope Drift",
  history: "History",
};

export function resolveHref(item: NavItem, projectId: string | undefined): string {
  if (item.href) return item.href;
  if (!projectId) return item.fallback ?? `/app/projects?next=${item.seg}`;
  return `/app/p/${projectId}${item.seg ? `/${item.seg}` : ""}`;
}
