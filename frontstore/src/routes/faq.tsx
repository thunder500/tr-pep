import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { SiteHeader } from "@/storefront/site-header";
import { SiteFooter } from "@/storefront/site-footer";

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "FAQ | Trusted-pep" },
      {
        name: "description",
        content:
          "Answers to common questions about Trusted-pep research compounds, payment, shipping, storage, and returns.",
      },
    ],
  }),
  component: FaqRoute,
});

const FAQS: { q: string; a: string }[] = [
  {
    q: "Are these products for human use?",
    a: "No. Every compound we sell is for laboratory and research use only. Our products are not drugs, supplements, or food, and they are not intended to diagnose, treat, cure, or prevent any disease. They are not for human or animal consumption. You must be at least 21 years old to purchase.",
  },
  {
    q: "How do I pay?",
    a: "We accept Zelle, Cash App, and crypto (BTC or USDT). Mainstream card processors do not allow research-peptide sales, so payment is handled manually. You place your order first, choose your preferred method at checkout, then send payment and include your order number so we can match it. As soon as the payment lands we confirm the order and ship it.",
  },
  {
    q: "How fast do you ship?",
    a: "Orders are packed and handled within about 48 hours of confirmed payment. We ship discreetly within the United States with tracked delivery, so most orders arrive within a few business days after they leave our facility.",
  },
  {
    q: "How should I store the products?",
    a: "Most compounds ship as lyophilized (freeze-dried) powder. Keep unopened vials in a cool, dark place away from direct light and heat. For long-term storage many researchers keep powder refrigerated or frozen. Once reconstituted, store as appropriate for your protocol and use within a reasonable window.",
  },
  {
    q: "Do you ship outside the US?",
    a: "We currently ship within the United States only. We do not offer international shipping at this time. If that changes we will announce it on the site.",
  },
  {
    q: "How do I track my order?",
    a: "Once your payment is confirmed and the order ships, we send tracking details to the email you used at checkout. Keep your order number handy so we can look things up quickly if you have a question.",
  },
  {
    q: "What is your refund policy?",
    a: "Because these are sensitive research materials, all sales are final once an order has shipped. If your package arrives damaged or there is a problem with what you received, contact us right away with your order number and we will make it right.",
  },
  {
    q: "Do orders include research supplies?",
    a: "No. Compounds are sold individually and do not include supplies such as bacteriostatic water or syringes. Most products are sold in powder form and require reconstitution before use in your research.",
  },
];

function FaqRoute() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground font-display">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">
          Help Center
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">
          Frequently Asked Questions
        </h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Everything you need to know about ordering, payment, shipping, and storing our
          research compounds. Still stuck? Our team is one message away.
        </p>

        <div className="mt-10 space-y-3">
          {FAQS.map((item, i) => {
            const isOpen = open === i;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-2xl border border-border/60 bg-card"
              >
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                >
                  <span className="text-base font-semibold md:text-lg">{item.q}</span>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border text-lg leading-none text-primary transition-transform ${
                      isOpen ? "rotate-45" : ""
                    }`}
                    aria-hidden="true"
                  >
                    +
                  </span>
                </button>
                {isOpen && (
                  <div className="px-6 pb-6 text-sm leading-relaxed text-muted-foreground">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-12 rounded-3xl border border-border/60 bg-secondary/40 p-8 text-center">
          <h2 className="text-xl font-bold">Still have a question?</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            If you did not find what you were looking for, reach out and we will get back to
            you quickly.
          </p>
          <Link
            to="/contact"
            className="mt-6 inline-block rounded-full bg-primary px-7 py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90"
          >
            Contact Us
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
