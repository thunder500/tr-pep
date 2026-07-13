import { describe, it, expect } from "vitest";
import { compactCatalog, isOrderQuestion, buildSystemPrompt, SAFETY_PERSONA } from "./chat-helpers";

describe("chat-helpers", () => {
  it("compactCatalog renders one line per product with variants", () => {
    const out = compactCatalog([
      { name: "Reta", tagline: "Triple agonist", category: "Incretin", variants: [{ label: "5 mg", price: 69 }, { label: "10 mg", price: 89 }] },
    ]);
    expect(out).toContain("Reta");
    expect(out).toContain("Incretin");
    expect(out).toContain("5 mg $69");
    expect(out).toContain("10 mg $89");
  });

  it("isOrderQuestion detects order intent", () => {
    expect(isOrderQuestion("where is my order?")).toBe(true);
    expect(isOrderQuestion("do you have a tracking number")).toBe(true);
    expect(isOrderQuestion("what is retatrutide")).toBe(false);
  });

  it("buildSystemPrompt always prepends the safety persona", () => {
    const p = buildSystemPrompt({ catalog: "C", faq: "F", storeBasics: "B", persona: "Be cheerful" });
    expect(p.startsWith(SAFETY_PERSONA)).toBe(true);
    expect(p).toContain("C"); expect(p).toContain("F"); expect(p).toContain("Be cheerful");
  });

  it("buildSystemPrompt includes orders summary when provided", () => {
    const p = buildSystemPrompt({ catalog: "C", faq: "F", storeBasics: "B", persona: "", orders: "Order TP-1 shipped" });
    expect(p).toContain("Order TP-1 shipped");
  });
});
