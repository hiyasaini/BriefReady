// TEST-ONLY stand-in for the Gemini REST API, used by the end-to-end tests.
// It mimics the generateContent response shape so the real server code path
// (validation, Quote Guard, streaming) is exercised. Never used in production.
import http from "node:http";

const PORT = Number(process.env.MOCK_GEMINI_PORT || 4010);

function analysisFor(request) {
  if (request.includes("modern website for my business")) {
    return {
      summary: "The client wants a business website with a modern, professional look, launched soon. Scope, content and dates are not defined.",
      findings: [
        { title: "Business website", status: "confirmed", dimension: "functionality", checklistKey: "deliverable", isDeliverable: true, priority: "high", quote: "website for my business", explanation: "The client explicitly asks for a website for their business.", clarificationQuestion: null },
        { title: "Visual style", status: "unclear", dimension: "design", checklistKey: "visual_style", priority: "medium", quote: "modern", explanation: "“Modern” is subjective and does not define a visual direction.", clarificationQuestion: "Could you share two or three websites you consider modern?" },
        { title: "Professional look", status: "unclear", dimension: "design", checklistKey: null, priority: "medium", quote: "look professional", explanation: "“Professional” describes a feeling, not a style.", clarificationQuestion: "Which brands look professional to you?" },
        { title: "Launch date", status: "unclear", dimension: "timeline", checklistKey: "deadline", priority: "high", quote: "launch it soon", explanation: "“Soon” is not a date.", clarificationQuestion: "What date do you need the website to go live?" },
        { title: "Number of pages", status: "missing", dimension: "functionality", checklistKey: "quantity", priority: "high", quote: null, explanation: "The request does not say how many pages are needed.", clarificationQuestion: "How many pages do you expect?" },
        { title: "Features", status: "missing", dimension: "functionality", checklistKey: "features", priority: "high", quote: null, explanation: "No features are listed.", clarificationQuestion: "Which features must the site have at launch?" },
        { title: "Content provider", status: "missing", dimension: "content", checklistKey: "content_provider", priority: "high", quote: null, explanation: "It is not clear who supplies text and images.", clarificationQuestion: "Will you provide the text and images?" },
        { title: "Contact form", status: "suggested", dimension: "functionality", checklistKey: null, priority: "low", quote: null, explanation: "Most business websites benefit from a simple contact form.", clarificationQuestion: null },
        { title: "Five pages", status: "confirmed", dimension: "functionality", checklistKey: null, priority: "medium", quote: "a five-page website", explanation: "Deliberately fabricated by the test mock to exercise the Quote Guard.", clarificationQuestion: null },
      ],
      vagueTerms: [{ phrase: "modern", dimension: "design", reason: "Subjective.", suggestion: "Ask for examples." }],
    };
  }
  const words = request.trim().split(/\s+/).slice(0, 4).join(" ");
  return {
    summary: "The client describes a project; most decisions are still open.",
    findings: [
      { title: "Requested work", status: "confirmed", dimension: "functionality", checklistKey: "deliverable", isDeliverable: true, priority: "high", quote: words, explanation: "Stated at the start of the request.", clarificationQuestion: null },
    ],
    vagueTerms: [],
  };
}

function answerFor(reply) {
  const m = reply.match(/\b\d{1,2}\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b/);
  if (m) return { verdict: "clear", quote: m[0], resolvedValue: `Launch on ${m[0]}`, proposedStatus: "confirmed", explanation: "The client gives an exact date." };
  return { verdict: "ambiguous", quote: null, resolvedValue: null, proposedStatus: "unclear", explanation: "The reply does not give a specific answer." };
}

http
  .createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      if (req.method !== "POST" || !req.url.includes(":generateContent")) {
        res.writeHead(404).end();
        return;
      }
      const json = JSON.parse(body || "{}");
      const prompt = json?.contents?.[0]?.parts?.[0]?.text ?? "";
      let out;
      if (prompt.includes("<<<MESSAGE")) {
        // Scope Drift: find a few known phrases in the new message; scope ids come from the prompt's scope list
        const msg = prompt.split("<<<MESSAGE\n")[1].split("\nMESSAGE>>>")[0];
        const scope = [...prompt.matchAll(/^- \[([^\]]+)\] \((\w+)\) (.+?)(?: — agreed words|$)/gm)].map((m) => ({ id: m[1], status: m[2], title: m[3] }));
        const find = (re) => scope.find((x) => re.test(x.title));
        const items = [];
        if (/add a blog/i.test(msg)) items.push({ title: "Blog", kind: "new", quote: "add a blog", relatedScopeId: null, explanation: "A blog was not part of the agreed scope.", question: null });
        const date = msg.match(/live by ([^.?!]+)/i);
        if (date) { const d = find(/launch|date|deadline/i); items.push({ title: "Launch date", kind: d && d.status !== "confirmed" ? "answers" : "change", quote: `live by ${date[1]}`, relatedScopeId: d ? d.id : null, explanation: "Gives a launch date.", question: null }); }
        if (/website/i.test(msg)) { const w = find(/website/i); if (w) items.push({ title: "Business website", kind: "in_scope", quote: "website", relatedScopeId: w.id, explanation: "Already agreed.", question: null }); }
        items.push({ title: "Mobile app", kind: "new", quote: "a matching mobile app", relatedScopeId: null, explanation: "Deliberately invented by the test mock to exercise the Quote Guard.", question: null });
        out = JSON.stringify({ summary: "The message adds new work and gives a launch date.", items });
      } else if (prompt.includes("<<<REQUEST")) {
        const request = prompt.split("<<<REQUEST\n")[1].split("\nREQUEST>>>")[0];
        if (request.includes("FORCE_ERROR_429")) {
          res.writeHead(429, { "Content-Type": "application/json" }).end(JSON.stringify({ error: { code: 429 } }));
          return;
        }
        if (request.includes("FORCE_MALFORMED")) out = "this is not json";
        else out = JSON.stringify(analysisFor(request));
      } else {
        const reply = prompt.split("<<<REPLY\n")[1]?.split("\nREPLY>>>")[0] ?? "";
        out = JSON.stringify(answerFor(reply));
      }
      setTimeout(() => {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: out }] } }] }));
      }, 400);
    });
  })
  .listen(PORT, "127.0.0.1", () => console.log(`mock gemini on ${PORT}`));
