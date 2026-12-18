import type { ChecklistKey, Dimension } from "./schemas";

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
  /** the checklist decision this word makes unclear, when it is not implied by the dimension */
  key?: ChecklistKey;
  /** marks rules written for Hinglish (Hindi–English) wording */
  hinglish?: true;
}

/**
 * Hinglish (Hindi–English) wording, in Roman and Devanagari script. Checked before the English rules so
 * the longer Hinglish phrase is quoted ("thoda modern", not just "modern"). Added in Round 3 after
 * measuring that the rules caught 7 of 35 vague phrases in our Hinglish test requests.
 */
const HINGLISH_RULES: VagueRule[] = [
  {
    id: "hi_fast_loading", hinglish: true,
    pattern: "(?:fast|tez|jaldi|turant) (?:load|open|khul|chal)\\p{L}*",
    label: "Fast loading (Hinglish)", dimension: "technical",
    reason: "“Fast” or “jaldi load” sets no measurable target for speed.",
    suggestion: "Is there a speed you need, for example pages opening in under three seconds on a phone?",
  },
  {
    id: "hi_time_asked", hinglish: true,
    pattern: "(?:ek|do|teen|char|\\d+) (?:hafte|haftey|din|mahine|mahina|week|weeks|days|months)(?: mein| me| main)? (?:ho|ban) ja(?:yega|yegi|ega|egi|ayega|ayegi)\\?",
    label: "Deadline asked, not agreed (Hinglish)", dimension: "timeline",
    reason: "The client is asking whether a time frame is possible, so no deadline has been agreed yet.",
    suggestion: "Which date must this be ready by, and is that date fixed?",
  },
  {
    id: "hi_festival", hinglish: true,
    pattern: "(?:diwali|deepawali|holi|eid|navratri|durga puja|ganpati|christmas|new year|festival|shaadi|wedding|season)(?: ke)? (?:se )?(?:pehle|pahle|tak|se pehle)",
    label: "Festival as deadline (Hinglish)", dimension: "timeline",
    reason: "A festival or season is not an exact date, and the work needs time for testing before it.",
    suggestion: "What exact date should it be live, keeping a few days for testing before the festival?",
  },
  {
    id: "hi_next_period", hinglish: true,
    pattern: "(?:next|agle|agla|agli|is|iss) (?:month|mahine|mahina|week|hafte|hafta)(?: tak| ke end tak| ke andar)?",
    label: "Next month / next week", dimension: "timeline",
    reason: "“Next month” or “agle hafte” could mean the start or the end of it, a difference of weeks.",
    suggestion: "Which exact date next month do you need it by?",
  },
  {
    id: "hi_soon", hinglish: true,
    pattern: "jaldi(?: se| jaldi| hi)?|jldi|jald hi|turant|fatafat|jitna jaldi ho sake|जल्दी(?: से)?|तुरंत|फटाफट",
    label: "Jaldi / turant", dimension: "timeline",
    reason: "“Jaldi” or “turant” gives no date, so the schedule and any rush charge cannot be agreed.",
    suggestion: "What is the latest date this must be ready by?",
  },
  {
    id: "hi_style_sa", hinglish: true,
    pattern: "(?:achha|accha|acha|achchha|achcha|badhiya|badiya|mast|sundar|zabardast|cute|simple|basic|stylish|classy|fancy|professional|modern|premium|unique|decent|sexy|अच्छा|बढ़िया|सुंदर|मस्त) (?:sa|si|se|wala|wali|type|सा|सी)",
    label: "“… sa” style (Hinglish)", dimension: "design",
    reason: "“Achha sa”, “simple sa” or “professional sa” describes a feeling, not a style the designer can follow.",
    suggestion: "Could you share two or three designs you like and say what you like about them?",
  },
  {
    id: "hi_nicely", hinglish: true,
    pattern: "(?:achhe|acche|ache|achche|badhiya|sahi|ekdum) (?:se|tarike se|tareeke se|dhang se)",
    label: "“Achhe se” (Hinglish)", dimension: "design",
    reason: "“Achhe se” (nicely) does not say what a good result looks like for this client.",
    suggestion: "How will you judge the result? Is there an example of the quality or style you want?",
  },
  {
    id: "hi_looks_good", hinglish: true,
    pattern: "(?:achhi|acchi|achi|achchhi|badhiya|sundar|mast|attractive) (?:dikh|lag)\\p{L}*|(?:look|design) (?:achha|accha|badhiya|mast|sundar) (?:hona|ho|chahiye)",
    label: "“Achhi dikhni chahiye” (Hinglish)", dimension: "design",
    reason: "Wanting it to look good does not say which style, colours or examples to follow.",
    suggestion: "Which websites or designs look good to you, and why?",
  },
  {
    id: "hi_slightly_style", hinglish: true,
    pattern: "thoda(?: sa)? (?:modern|premium|professional|stylish|classy|trendy|trending|unique|simple|fancy|colou?rful|bold)|(?:corporate|premium|rich|classy|royal|desi|trendy|trending|modern|professional) (?:look|feel|style|vibe)",
    label: "Style word (Hinglish)", dimension: "design",
    reason: "“Thoda modern” or “corporate look” is a direction, not a design decision.",
    suggestion: "Could you point to a few examples that have the look you mean?",
  },
  {
    id: "hi_everything", hinglish: true, key: "features",
    pattern: "sab(?: kuch|kuch)|sabkuch|sab features|saare features|sare features|saari features|saari cheezein|sari cheezein|jo bhi (?:chahiye|zaroori|zaruri)(?: ho)?|jo (?:zaroori|zaruri) ho|सब कुछ|सारे features",
    label: "“Sab kuch” (Hinglish)", dimension: "functionality",
    reason: "“Sab features” leaves the feature list open, so the work cannot be estimated.",
    suggestion: "Which features are essential for launch, and which can come later?",
  },
  {
    id: "approx_quantity", key: "quantity",
    pattern: "(?:about|around|approx(?:imately)?|roughly|maybe|lagbhag|takriban|karib|kareeb|qareeb|लगभग) \\d[\\d,]*|\\d+ ?(?:-|–|to|or|se|ya) ?\\d+ (?:pages|page|screens|products|items|videos|posts|designs|options|concepts)",
    label: "Approximate number", dimension: "functionality",
    reason: "An approximate number (“lagbhag 200”, “5-6 pages”) still leaves the amount of work open.",
    suggestion: "What is the exact number you need at launch?",
  },
  {
    id: "hi_few", hinglish: true, key: "quantity",
    pattern: "(?:kuch|thode|thodi|kai) (?:products|pages|features|screens|items|designs|options|photos|videos|posts)|(?:bahut|kaafi|kafi) (?:saare|sare|saari|sari|zyada)|बहुत सारे",
    label: "“Kuch / bahut saare” (Hinglish)", dimension: "functionality",
    reason: "“Kuch” (some) or “bahut saare” (many) is not a number, so effort and price stay open.",
    suggestion: "Exactly how many do you need?",
  },
  {
    id: "hi_you_decide", hinglish: true,
    pattern: "(?:aap|tum)(?: hi)? (?:dekh lo|dekh lena|decide kar lo|decide karo|decide kar lena|samajh lo|choose kar lo|select kar lo)|(?:aap|aapke|apne|tumhare|aapne) (?:hisaab|hisab) se|jaisa (?:aapko|tumko|aap|tum)(?: ko)? (?:theek|thik|sahi|achha) lage|aap jaano",
    label: "“Aap dekh lo” (Hinglish)", dimension: "design",
    reason: "The client hands the decision to you. Without their approval, it can be reopened after the work is done.",
    suggestion: "Shall I suggest two options for you to choose from, so the final choice is yours?",
  },
  {
    id: "hi_cheap", hinglish: true,
    pattern: "sast[aie]|budget kam(?: hai)?|kam (?:budget|paise|paison|kharch\\p{L}*|rate|daam)|zyada kharcha mat\\p{L}*|reasonable (?:rate|price|budget)|theek[- ]?thaak (?:rate|price)|सस्ता|सस्ती",
    label: "“Sasta / budget kam” (Hinglish)", dimension: "responsibilities",
    reason: "“Sasta” or “budget kam hai” gives no figure, so the scope cannot be matched to the budget.",
    suggestion: "What budget range do you have in mind, so I can suggest what fits in it?",
  },
  {
    id: "hi_revisions", hinglish: true, key: "revisions",
    pattern: "\\d ?(?:-|–|se|ya) ?\\d (?:baar|bar)|(?:ek|do|teen) (?:do|teen|char) (?:baar|bar)|jitni baar|kitni bhi baar|unlimited (?:changes|revisions)",
    label: "Number of changes (Hinglish)", dimension: "responsibilities",
    reason: "“2-3 baar” as a question or a range does not fix how many rounds of changes are included.",
    suggestion: "How many rounds of changes should be included in the price?",
  },
  {
    id: "hi_like_app", hinglish: true, key: "features",
    pattern: "(?:zomato|swiggy|amazon|flipkart|uber|ola|rapido|instagram|whatsapp|netflix|myntra|meesho|paytm|phonepe|zepto|blinkit|urban company|byju'?s|olx|nykaa) (?:type|jaisa|jaisi|jaise|jesa|wala|wali|clone)|\\p{L}+ (?:jaisa|jaisi|jaise|jesa)(?= (?:app|website|site|store|design|logo|banana|chahiye))",
    label: "“Zomato type” (Hinglish)", dimension: "functionality",
    reason: "Naming a big app does not say which of its many features are needed; copying all of them is a large project.",
    suggestion: "Which three or four features of that app do you need first?",
  },
];

export const VAGUE_RULES: VagueRule[] = [
  ...HINGLISH_RULES,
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
  key?: ChecklistKey;
}

export function detectVagueTerms(text: string, rules: VagueRule[] = VAGUE_RULES): RuleHit[] {
  const hits: RuleHit[] = [];
  for (const rule of rules) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${rule.pattern})(?![\\p{L}\\p{N}])`, "giu");
    for (const m of text.matchAll(re)) {
      const start = m.index!;
      const end = start + m[0].length;
      if (hits.some((h) => start < h.end && end > h.start)) continue; // first rule wins on overlap
      hits.push({ ruleId: rule.id, phrase: text.slice(start, end), start, end, dimension: rule.dimension, reason: rule.reason, suggestion: rule.suggestion, key: rule.key });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}
