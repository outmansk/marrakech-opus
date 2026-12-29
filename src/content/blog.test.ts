import { describe, expect, it } from "vitest";
import { FILE_ARTICLES, articleFaq, isThinArticle } from "./blog";

describe("English relocation guide", () => {
  const guide = FILE_ARTICLES.find(a => a.slug === "moving-to-marrakech-expat-guide")!;
  it("keeps its canonical slug and the French and Spanish translation group", () => {
    expect(guide.lang).toBe("en");
    expect(guide.translation_key).toBe("s-installer-marrakech");
    expect(FILE_ARTICLES.filter(a => a.translation_key === guide.translation_key).map(a => a.lang).sort()).toEqual(["en", "es", "fr"]);
    expect(isThinArticle(guide.content)).toBe(false);
  });
  it("links to the rental hub, request form and primary relocation resources", () => {
    for (const link of ["/en/long-term-rental", "/en/demande", "gov.uk/guidance/living-in-morocco", "travel.state.gov/", "biamarrakech.com/application-process/", "asm.ac.ma/general-information/"]) {
      expect(guide.content).toContain(link);
    }
    expect(guide.content).toContain("Fez road (Route de Fès), kilometre 12");
    expect(guide.content).toContain("Ouarzazate road, kilometre 9");
    expect(guide.meta_title).toContain("UK or USA");
  });
  it("publishes extractable FAQs and does not promise a fixed deposit or residency", () => {
    const faqs = articleFaq(guide.content);
    expect(faqs).toHaveLength(6);
    expect(faqs.find(f => f.q.includes("What documents"))?.a).toContain("for each home");
    expect(faqs.find(f => f.q.includes("residence permit"))?.a).toContain("not a residence permit");
    expect(guide.content).not.toContain("one month’s rent for an unfurnished home");
  });
});
