import type { Dimension } from "./schemas";

/**
 * VAGUE-TERM RULES
 * ----------------
 * A maintainable list of words and phrases that almost always need
 * clarification. Rules run in code on every analysis, so these terms are
 * flagged even if the AI misses them. Add new rules here.
 */
export interface VagueRule {
  id: string;
  /** Regex source; matched case-insensitively on word boundaries. */
  pattern: string;
  label: string;
  dimension: Dimension;
  reason: string;
  suggestion: string;
}

export const VAGUE_RULES: VagueRule[] = [
  // More specific phrases first: on overlap the first rule wins (e.g. "load fast" before "fast").
  {
    id: "fast_loading",
    pattern: "(?:load(?:s|ing)?|run(?:s)?|work(?:s)?) (?:fast|quickly)|fast[- ]loading|lightning[- ]fast|high[- ]performance",
    label: "Fast loading",
    dimension: "technical",
    reason: "Speed is not measurable as written: no target load time, device or connection is given.",
    suggestion: "Is there a speed you need to meet, for example pages loading in under three seconds on mobile?",
  },
  {
    id: "modern",
    pattern: "modern",
    label: "Modern",
    dimension: "design",
    reason: "“Modern” means different things to different people: minimal, bold, animated, dark mode and more.",
    suggestion: "Could you share two or three websites or designs you consider modern?",
  },
  {
    id: "professional",
    pattern: "professional(?:ly)?",
    label: "Professional",
    dimension: "design",
    reason: "“Professional” describes a feeling, not a visual style, layout or tone of voice.",
    suggestion: "Which brands or websites look professional to you, and what do you like about them?",
  },
  {
    id: "premium",
    pattern: "premium|luxur(?:y|ious)",
    label: "Premium",
    dimension: "design",
    reason: "“Premium” can mean minimal, elegant, gold accents or high-end photography. The visual direction is open.",
    suggestion: "Can you point to a few brands whose look feels premium to you?",
  },
  {
    id: "clean",
    pattern: "clean",
    label: "Clean",
    dimension: "design",
    reason: "“Clean” does not define colours, typography, spacing or level of detail.",
    suggestion: "Do you have examples of clean designs you like, and any colours or fonts to avoid?",
  },
  {
    id: "asap",
    pattern: "asap|as soon as possible|urgent(?:ly)?|right away|immediately",
    label: "ASAP",
    dimension: "timeline",
    reason: "“ASAP” gives no date, so the schedule and the price for rush work cannot be agreed.",
    suggestion: "What is the latest date this must be live, and is there an event driving that date?",
  },
  {
    id: "soon",
    pattern: "soon|shortly|quickly|quick|fast|in no time",
    label: "Soon / quickly",
    dimension: "timeline",
    reason: "Words like “soon” or “quickly” do not set a deadline, so expectations can differ by weeks.",
    suggestion: "What exact date do you need this by?",
  },
  {
    id: "user_friendly",
    pattern: "user[- ]friendly|easy to use|intuitive|simple to use",
    label: "User-friendly",
    dimension: "functionality",
    reason: "“User-friendly” does not say who the users are or which tasks must be easy.",
    suggestion: "Who will use this most, and what are the two or three things they must be able to do easily?",
  },
  {
    id: "complete",
    pattern: "complete|full[- ]fledged|fully functional|end[- ]to[- ]end",
    label: "Complete",
    dimension: "functionality",
    reason: "“Complete” has no boundary. Without a feature list, the scope can grow without limit.",
    suggestion: "Could you list the features or pages that must be included for this to count as complete?",
  },
  {
    id: "everything",
    pattern: "everything|all (?:the )?(?:necessary |needed |required |basic |standard )?features|whatever is needed|anything else",
    label: "Everything",
    dimension: "functionality",
    reason: "“Everything” makes the scope open-ended and impossible to estimate.",
    suggestion: "Which features are essential for launch, and which could come later?",
  },
  {
    id: "high_quality",
    pattern: "high[- ]quality|top[- ]quality|best quality|world[- ]class",
    label: "High-quality",
    dimension: "design",
    reason: "“High-quality” is not measurable unless the client says how quality will be judged.",
    suggestion: "How will you decide the work is high-quality? Are there examples or standards to match?",
  },
  {
    id: "simple",
    pattern: "simple|basic|minimal",
    label: "Simple",
    dimension: "functionality",
    reason: "“Simple” can describe the design, the number of features or the budget. It needs a concrete meaning.",
    suggestion: "When you say simple, do you mean fewer pages, fewer features or a minimal look?",
  },
  {
    id: "few",
    pattern: "a few|several|a couple of|a bunch of",
    label: "A few / some",
    dimension: "functionality",
    reason: "An unspecified quantity makes the amount of work, and the price, uncertain.",
    suggestion: "Exactly how many do you need?",
  },
  {
    id: "attractive",
    pattern: "attractive|beautiful|eye[- ]catching|stunning|sleek|elegant|nice[- ]looking|look good",
    label: "Attractive",
    dimension: "design",
    reason: "Aesthetic words are subjective and do not define a design direction.",
    suggestion: "Could you share examples of designs you find attractive?",
  },
  {
    id: "affordable",
    pattern: "cheap|affordable|low[- ]cost|budget[- ]friendly",
    label: "Affordable",
    dimension: "responsibilities",
    reason: "No budget figure is given, so scope and price cannot be matched.",
    suggestion: "What budget range do you have in mind for this project?",
  },
  {
    id: "secure",
    pattern: "secure|safe and secure|fully secure",
    label: "Secure",
    dimension: "technical",
    reason: "“Secure” does not say what must be protected, from what, or which standards apply.",
    suggestion: "What data will the site handle, and are there security or compliance requirements we must meet?",
  },
  {
    id: "scalable",
    pattern: "scalable|scale up|future[- ]proof",
    label: "Scalable",
    dimension: "technical",
    reason: "No expected traffic, users or growth is given, so the technical setup cannot be sized.",
    suggestion: "Roughly how many visitors or users do you expect at launch and in a year?",
  },
  {
    id: "etc",
    pattern: "etc\\.?|and so on|and more",
    label: "Etc.",
    dimension: "functionality",
    reason: "Open-ended lists leave out items the client may expect to be included.",
    suggestion: "Could you list every item you expect to be included?",
  },
];

export interface RuleHit {
  ruleId: string;
  phrase: string;
  start: number;
  end: number;
  dimension: Dimension;
  reason: string;
  suggestion: string;
}

export function detectVagueTerms(text: string, rules: VagueRule[] = VAGUE_RULES): RuleHit[] {
  const hits: RuleHit[] = [];
  for (const rule of rules) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${rule.pattern})(?![\\p{L}\\p{N}])`, "giu");
    for (const m of text.matchAll(re)) {
      const start = m.index!;
      const end = start + m[0].length;
      if (hits.some((h) => start < h.end && end > h.start)) continue; // first rule wins on overlap
      hits.push({ ruleId: rule.id, phrase: text.slice(start, end), start, end, dimension: rule.dimension, reason: rule.reason, suggestion: rule.suggestion });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}
