/** Simulated model outputs used ONLY in tests. They are never shown in the product. */
export const BUSINESS_REQUEST = "I need a modern website for my business. Make it look professional and launch it soon.";

export const goodBusiness = {
  summary: "The client wants a business website with a modern, professional look and a quick launch.",
  findings: [
    { title: "Business website", status: "confirmed", dimension: "functionality", checklistKey: "deliverable", isDeliverable: true, priority: "high", quote: "website for my business", explanation: "The client explicitly asks for a website for their business.", clarificationQuestion: null },
    { title: "Visual style", status: "unclear", dimension: "design", checklistKey: "visual_style", priority: "medium", quote: "modern", explanation: "Modern is subjective.", clarificationQuestion: "Could you share examples of modern sites you like?" },
    { title: "Professional look", status: "unclear", dimension: "design", checklistKey: null, priority: "medium", quote: "look professional", explanation: "Professional is not defined.", clarificationQuestion: "What does professional mean to you?" },
    { title: "Launch date", status: "unclear", dimension: "timeline", checklistKey: "deadline", priority: "high", quote: "launch it soon", explanation: "Soon is not a date.", clarificationQuestion: "What date do you need it live?" },
    { title: "Number of pages", status: "missing", dimension: "functionality", checklistKey: "quantity", priority: "high", quote: "five pages", explanation: "Not specified.", clarificationQuestion: "How many pages?" },
    { title: "Contact form", status: "suggested", dimension: "functionality", checklistKey: null, priority: "low", quote: null, explanation: "Most business sites benefit from one.", clarificationQuestion: null },
    { title: "Business website", status: "confirmed", dimension: "functionality", checklistKey: "deliverable", isDeliverable: true, priority: "high", quote: "website for my business", explanation: "duplicate", clarificationQuestion: null },
  ],
  vagueTerms: [
    { phrase: "modern", dimension: "design", reason: "Subjective.", suggestion: "Ask for examples." },
    { phrase: "cutting-edge", dimension: "design", reason: "Not in the text.", suggestion: "n/a" },
  ],
};

export const fabricated = {
  summary: "The client wants a 5 page website.",
  findings: [
    { title: "Five pages", status: "confirmed", dimension: "functionality", checklistKey: "quantity", priority: "high", quote: "a five page website", explanation: "Made up.", clarificationQuestion: null },
    { title: "Blog", status: "confirmed", dimension: "functionality", checklistKey: "features", priority: "high", quote: "with a blog section", explanation: "Made up.", clarificationQuestion: null },
  ],
  vagueTerms: [],
};
