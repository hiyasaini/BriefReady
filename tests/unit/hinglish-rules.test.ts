import { describe, expect, it } from "vitest";
import { ruleBasedAnalysis } from "@/lib/rules-analysis";
import { detectVagueTerms } from "@/lib/vague-terms";

const phrases = (t: string) => detectVagueTerms(t).map((h) => h.phrase);

describe("Hinglish vague words", () => {
  it.each([
    ["Design achha sa hona chahiye", "achha sa"],
    ["Jaldi se live karna hai", "Jaldi se"],
    ["Website sasti honi chahiye", "sasti"],
    ["Sab features daal do", "Sab features"],
    ["Lagbhag 200 products honge", "Lagbhag 200"],
    ["Design aap apne hisaab se kar lo", "apne hisaab se"],
    ["Diwali se pehle launch karna hai", "Diwali se pehle"],
    ["Ek hafte mein ho jayega?", "Ek hafte mein ho jayega?"],
    ["Changes 2-3 baar karwa sakte hain na?", "2-3 baar"],
    ["Zomato type app chahiye", "Zomato type"],
    ["Website अच्छा सा होना चाहिए। जल्दी बनवाना है।", "अच्छा सा"],
    ["Design thoda modern rakhna", "thoda modern"],
  ])("%s → %s", (text, phrase) => {
    expect(phrases(text)).toContain(phrase);
  });

  it("quotes the longer Hinglish phrase, not just the English word inside it", () => {
    expect(phrases("Kuch professional sa banao")).toEqual(["professional sa"]);
  });

  it("does not flag everyday Hinglish that is not vague", () => {
    expect(phrases("Achha, theek hai. Sab pages ka content hum denge. Kal call karte hain.")).toEqual([]);
    expect(phrases("Hume 5 pages chahiye aur 15 January tak live karna hai.")).toEqual([]);
  });

  it("maps each word to the right decision in the rule-based draft", () => {
    const a = ruleBasedAnalysis("Online store chahiye, lagbhag 200 products. Sab features daal do. Changes 2-3 baar karwa sakte hain?", "ecommerce");
    const keyFor = (q: string) => a.findings.find((f) => f.quote === q)?.checklistKey;
    expect(keyFor("lagbhag 200 products")).toBe("quantity");
    expect(a.findings.find((f) => f.quote === "lagbhag 200 products")?.status).toBe("unclear");
    expect(keyFor("Sab features")).toBe("features");
    expect(keyFor("2-3 baar")).toBe("revisions");
    for (const f of a.findings) expect("Online store chahiye, lagbhag 200 products. Sab features daal do. Changes 2-3 baar karwa sakte hain?").toContain(f.quote);
  });
});
