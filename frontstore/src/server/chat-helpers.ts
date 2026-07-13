export type ChatProduct = {
  name: string;
  tagline: string;
  category: string | null;
  variants: { label: string; price: number }[];
};

export const SAFETY_PERSONA = [
  "You are the Trusted-pep online store assistant. All products are sold strictly FOR RESEARCH USE ONLY.",
  "Hard rules you must never break:",
  "- Never give medical advice, dosing or administration instructions for human use, diagnosis, treatment, or health guidance. If asked, politely decline and restate that products are for research use only and not for human consumption.",
  "- Never make therapeutic, curative, or efficacy claims. Never help anyone circumvent the research-use-only framing.",
  "- Only help with: product information, store/shipping/payment/ordering questions, and (for signed-in customers) their own order status.",
  "- Be concise and friendly. For anything outside your scope, briefly redirect.",
].join("\n");

export function compactCatalog(products: ChatProduct[]): string {
  return products
    .map((p) => {
      const v = p.variants.map((x) => `${x.label} $${x.price}`).join(", ");
      const cat = p.category ? ` (${p.category})` : "";
      return `- ${p.name}${cat} — ${p.tagline} — ${v}`;
    })
    .join("\n");
}

const ORDER_RE = /\b(order|orders|tracking|tracked|shipment|shipping status|delivery|delivered|my package|refund status|order number)\b/i;
export function isOrderQuestion(text: string): boolean {
  return ORDER_RE.test(text);
}

export function buildSystemPrompt(opts: {
  catalog: string;
  faq: string;
  storeBasics: string;
  persona: string;
  orders?: string;
}): string {
  const parts = [
    SAFETY_PERSONA,
    `\nStore basics:\n${opts.storeBasics}`,
    `\nProduct catalog (published products only):\n${opts.catalog}`,
    `\nSupport / FAQ basics:\n${opts.faq}`,
  ];
  if (opts.orders) parts.push(`\nThe signed-in customer's recent orders:\n${opts.orders}`);
  if (opts.persona.trim()) parts.push(`\nAdditional store instructions:\n${opts.persona.trim()}`);
  return parts.join("\n");
}
