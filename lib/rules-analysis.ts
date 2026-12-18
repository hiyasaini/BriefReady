import type { ChecklistKey, Dimension, ModelAnalysis, ModelFinding, ProjectType } from "./schemas";
import { detectVagueTerms } from "./vague-terms";

/**
 * RULE-BASED DRAFT
 * ----------------
 * Used only when Gemini cannot be reached (busy, timing out or rate-limited), so the user is never left with nothing.
 * It is deliberately conservative:
 *   - it reports only what it can quote EXACTLY from the request (the same Quote Guard then checks every quote);
 *   - vague words become "unclear" findings, using the same vague-term rules as the AI pipeline;
 *   - everything it cannot find is left to the checklist step, which adds it as "missing" with a question.
 * It never interprets meaning, never suggests extras and never guesses. The analysis is labelled "rule-based draft".
 */

type Hit = { title: string; dimension: Dimension; key: ChecklistKey | null; quote: string; status: "confirmed" | "unclear"; why: string; question?: string; deliverable?: boolean };

const NUM = "(?:\\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|fifty|hundred)";
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

/** Each rule: a pattern (matched case-insensitively on word boundaries) and how to describe a match. */
const RULES: Array<{ re: string; make: (m: string) => Omit<Hit, "quote">; accept?: (m: string) => boolean }> = [
  // what is being delivered
  {
    re: "(?:e-?commerce (?:website|site|store)|online (?:store|shop)|web ?shop|shop page|landing page|portfolio (?:website|site)|mobile app(?:lication)?|ios app|android app|web app(?:lication)?|website|web site|logo(?: design)?|brand(?:ing)? (?:identity|kit)|app)(?: for (?:my|our|a|the) [\\p{L}\\p{N}'-]+(?: [\\p{L}\\p{N}'-]+)?)?",
    make: (m) => ({ title: cap(m.split(" for ")[0]), dimension: "functionality", key: "deliverable", status: "confirmed", deliverable: true, why: "The request names this as the thing to deliver." }),
  },
  // size and quantity
  {
    re: `${NUM}[ -](?:pages?|products?|screens?|sections?|concepts?|items?|categories|languages?)`,
    make: (m) => ({ title: `Quantity: ${m}`, dimension: "functionality", key: "quantity", status: "confirmed", why: "The request states a number." }),
  },
  {
    re: "(?:a few|some|several|many|lots of|a lot of|multiple|a couple of) (?:pages?|products?|screens?|sections?|concepts?|items?)",
    make: (m) => ({ title: "Quantity", dimension: "functionality", key: "quantity", status: "unclear", why: `“${m}” is not a number.`, question: "Roughly how many do you expect?" }),
  },
  // deadline
  {
    re: `(?:by|before|on|until|due|launch(?:ing)? (?:on|by|in)|ready (?:by|on))? ?(?:\\d{1,2}(?:st|nd|rd|th)? ${MONTH}(?:,? \\d{4})?|${MONTH} \\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}|within ${NUM} (?:days?|weeks?|months?)|in ${NUM} (?:days?|weeks?|months?))`,
    make: () => ({ title: "Deadline", dimension: "timeline", key: "deadline", status: "confirmed", why: "The request gives a date or a time frame." }),
  },
  // features
  {
    re: "contact form|booking(?: system)?|appointments?|online payments?|payment gateway|payments?|checkout|shopping cart|cart|user accounts?|log ?in|sign[- ]?up|newsletter|blog|gallery|search|live chat|chat|reviews?|wishlist|inventory|admin (?:panel|dashboard)|dashboard|notifications?|push notifications|multilingual|multi-language|google maps?|map|subscriptions?|order tracking|coupons?|discount codes?|analytics",
    make: (m) => ({ title: `Feature: ${cap(m)}`, dimension: "functionality", key: "features", status: "confirmed", why: "The request names this feature." }),
  },
  // visual direction
  {
    re: "(?:like|similar to|inspired by) (?:[\\p{L}\\p{N}-]+\\.(?:com|in|io|co|org|net)|[A-Z][\\p{L}\\p{N}&'-]+(?:'s)?(?: (?:website|site|app|logo))?)|(?:colou?rs?|palette)(?: (?:should be|are|in|of|like))? (?:black|white|blue|navy|green|red|orange|yellow|purple|pink|gold|silver|grey|gray|beige|brown|teal|maroon)(?:(?:,| and| &) (?:black|white|blue|navy|green|red|orange|yellow|purple|pink|gold|silver|grey|gray|beige|brown|teal|maroon))*",
    make: () => ({ title: "Visual reference", dimension: "design", key: "visual_style", status: "confirmed", why: "The request points to a concrete example or colours." }),
    // matching is case-insensitive, so check here that "like X" names a real example (a domain or a Capitalised name), not "like it"
    accept: (m) => /colou?rs?|palette/i.test(m) || /\.(?:com|in|io|co|org|net)\b/i.test(m) || /^(?:like|similar to|inspired by) \p{Lu}/u.test(m),
  },
  // brand assets
  {
    re: "(?:(?:our|my|existing|current|we have (?:a|an)?|i have (?:a|an)?) ?(?:logo|brand colou?rs|brand guidelines?|brand fonts?|style guide))",
    make: () => ({ title: "Existing brand assets", dimension: "design", key: "brand_assets", status: "confirmed", why: "The request says brand assets already exist." }),
  },
  // revisions
  {
    re: `${NUM} (?:rounds? of )?revisions?|unlimited revisions`,
    make: (m) => (/unlimited/i.test(m)
      ? { title: "Revisions", dimension: "responsibilities", key: "revisions", status: "unclear", why: "Unlimited revisions are open-ended and need a limit.", question: "How many rounds of revisions should the price include?" }
      : { title: "Revision rounds", dimension: "responsibilities", key: "revisions", status: "confirmed", why: "The request states a number of revisions." }),
  },
  // who provides content
  {
    re: "(?:i|we|i'll|we'll|i will|we will) (?:can )?(?:provide|supply|send|write|share|give you) (?:all )?(?:the )?(?:text|content|copy|photos|images|pictures|product photos)|you (?:will |can |should )?(?:write|create|provide|source) (?:the |all )?(?:text|content|copy|photos|images)",
    make: () => ({ title: "Content provider", dimension: "content", key: "content_provider", status: "confirmed", why: "The request says who supplies the content." }),
  },
  // approval
  {
    re: "(?:i|we|my (?:partner|boss|manager|team)|the (?:owner|director|founder)) (?:will |would )?(?:approve|sign off|make the final decision|decide)",
    make: () => ({ title: "Approver", dimension: "responsibilities", key: "approval", status: "confirmed", why: "The request says who approves the work." }),
  },
  // handover
  {
    re: "source files?|editable files?|figma files?|psd|ai files?|vector files?|admin access|training|handover|documentation",
    make: (m) => ({ title: `Handover: ${cap(m)}`, dimension: "responsibilities", key: "handover", status: "confirmed", why: "The request names something to hand over." }),
  },
  // platform
  {
    re: "wordpress|woocommerce|shopify|wix|squarespace|webflow|magento|react native|react|next\\.?js|flutter|laravel|django|ios and android|ios|android",
    make: (m) => ({ title: `Platform: ${cap(m)}`, dimension: "technical", key: "platform", status: "confirmed", why: "The request names a platform or technology." }),
  },
  // hosting
  {
    re: "(?:i|we) (?:already )?(?:have|own) (?:a |the |our )?(?:domain|hosting|server)|hosting|domain(?: name)?",
    make: (m) => (/(have|own)/i.test(m)
      ? { title: "Domain or hosting", dimension: "technical", key: "hosting", status: "confirmed", why: "The request says the client already has this." }
      : { title: "Domain or hosting", dimension: "technical", key: "hosting", status: "unclear", why: "Hosting or a domain is mentioned, but not who arranges or pays for it.", question: "Do you already have a domain and hosting, or should I arrange them?" }),
  },
];

const VAGUE_KEY: Partial<Record<Dimension, ChecklistKey>> = { timeline: "deadline", design: "visual_style" };

function cap(s: string) {
  const t = s.trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Build a draft analysis from the (masked) request text using rules only. Every quote is an exact slice of `text`. */
export function ruleBasedAnalysis(text: string, projectType: ProjectType): ModelAnalysis {
  const taken: Array<[number, number]> = [];
  const hits: Hit[] = [];
  const titles = new Set<string>();

  for (const rule of RULES) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${rule.re})(?![\\p{L}\\p{N}])`, "giu");
    for (const m of text.matchAll(re)) {
      const quote = m[0].trim();
      const start = m.index! + m[0].indexOf(quote);
      const end = start + quote.length;
      if (!quote || taken.some(([a, b]) => start < b && end > a)) continue;
      if (rule.accept && !rule.accept(quote)) continue;
      const h = { ...rule.make(quote), quote };
      // keep one deliverable and one finding per title, so the draft stays readable
      if (titles.has(h.title) || (h.deliverable && hits.some((x) => x.deliverable))) continue;
      titles.add(h.title);
      taken.push([start, end]);
      hits.push(h);
    }
  }

  // vague words become unclear findings, with the rule's own reason and question
  for (const v of detectVagueTerms(text)) {
    const key = v.key ?? VAGUE_KEY[v.dimension] ?? null;
    const clash = taken.findIndex(([a, b]) => v.start < b && v.end > a);
    if (clash >= 0) {
      // "lagbhag 200" qualifies "200 products": an approximate or vague word about the same decision wins
      if (!key || hits[clash]?.key !== key) continue;
      const [a, b] = taken[clash];
      const start = Math.min(a, v.start), end = Math.max(b, v.end);
      const quote = text.slice(start, end);
      taken[clash] = [start, end];
      hits[clash] = { title: cap(v.phrase.length > 40 ? v.phrase.slice(0, 40) : v.phrase), dimension: v.dimension, key, quote, status: "unclear", why: v.reason, question: v.suggestion };
      continue;
    }
    taken.push([v.start, v.end]);
    hits.push({ title: cap(v.phrase.length > 40 ? v.phrase.slice(0, 40) : v.phrase), dimension: v.dimension, key: v.key ?? VAGUE_KEY[v.dimension] ?? null, quote: v.phrase, status: "unclear", why: v.reason, question: v.suggestion });
  }

  const findings: ModelFinding[] = hits.slice(0, 36).map((h) => ({
    title: h.title.slice(0, 120),
    status: h.status,
    dimension: h.dimension,
    checklistKey: h.key,
    isDeliverable: Boolean(h.deliverable),
    priority: h.key === "deliverable" || h.key === "deadline" || h.key === "quantity" ? "high" : "medium",
    quote: h.quote,
    explanation: h.why,
    clarificationQuestion: h.status === "unclear" ? (h.question ?? `Could you say more about “${h.quote}”?`) : null,
  }));

  const confirmed = findings.filter((f) => f.status === "confirmed").length;
  const unclear = findings.length - confirmed;
  const noun = { website: "website", ecommerce: "online store", mobile_app: "app", logo_branding: "logo or branding", other: "project" }[projectType];
  return {
    summary: `Rule-based draft for a ${noun} request: ${confirmed} ${confirmed === 1 ? "item" : "items"} stated clearly and ${unclear} vague ${unclear === 1 ? "item" : "items"} found by BriefReady's built-in rules. Gemini was unavailable, so meaning was not interpreted. Re-run with AI for a full analysis.`,
    // the schema needs at least one finding; the checklist step adds every missing decision anyway
    findings: findings.length
      ? findings
      : [{ title: `The ${noun}`, status: "missing", dimension: "functionality", checklistKey: "deliverable", isDeliverable: false, priority: "high", quote: null, explanation: "The rules could not find a clear deliverable in the request.", clarificationQuestion: `Could you describe exactly what you need delivered?` }],
    vagueTerms: [],
  };
}
