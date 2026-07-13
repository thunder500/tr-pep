import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/storefront/site-header";
import { SiteFooter } from "@/storefront/site-footer";

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: "Support | Trusted-pep" },
      {
        name: "description",
        content:
          "How ordering and manual payment work at Trusted-pep, plus shipping, handling, and our research-use-only terms and conditions.",
      },
    ],
  }),
  component: SupportRoute,
});

const ORDER_STEPS: { title: string; body: string }[] = [
  {
    title: "Place your order",
    body: "Add the compounds you need to your cart and check out. You will receive an order number on the confirmation screen. No card is required and nothing is charged automatically.",
  },
  {
    title: "Choose how to pay",
    body: "Pick Zelle, Cash App, or crypto (BTC or USDT) at checkout. We show the exact total and the payment details for the method you select.",
  },
  {
    title: "Send payment with your order number",
    body: "Send the exact total using your chosen method and include your order number in the memo or note. This is what lets us match your payment to your order.",
  },
  {
    title: "We confirm and ship",
    body: "Once the payment arrives we confirm your order and ship it discreetly. We email tracking details to the address you used at checkout.",
  },
];

function SupportRoute() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground font-display">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">
          Help Center
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">Support</h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Here is how ordering and manual payment work, what to expect from shipping, and the
          terms that apply to every order. If anything is unclear, reach out and we will help.
        </p>

        {/* How ordering + payment works */}
        <section className="mt-12">
          <h2 className="text-2xl font-bold tracking-tight">How ordering and payment work</h2>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
            Mainstream card processors do not allow research-peptide sales, so we use simple
            manual payment methods. The flow is quick and you stay in control the whole way.
          </p>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2">
            {ORDER_STEPS.map((step, i) => (
              <li
                key={step.title}
                className="rounded-2xl border border-border/60 bg-card p-6"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
                  {i + 1}
                </span>
                <h3 className="mt-4 font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Shipping & handling */}
        <section className="mt-12">
          <h2 className="text-2xl font-bold tracking-tight">Shipping and handling</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border/60 bg-card p-6">
              <h3 className="font-semibold text-primary">Handling time</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Orders are packed and handled within about 48 hours of confirmed payment.
                Weekends and holidays may add a little time.
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-card p-6">
              <h3 className="font-semibold text-primary">Discreet US shipping</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                We ship within the United States only, in plain, discreet packaging with
                tracked delivery. We do not ship internationally at this time.
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-card p-6">
              <h3 className="font-semibold text-primary">Shipping cost</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Flat $15 shipping on every order, and free shipping on orders over $300.
                The exact total is shown before you pay.
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-card p-6">
              <h3 className="font-semibold text-primary">Tracking</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Once your order ships we email tracking to the address you used at checkout.
                Keep your order number handy if you need to ask about a shipment.
              </p>
            </div>
          </div>
        </section>

        {/* Terms & Conditions / Research Use Only */}
        <section id="terms" className="mt-12 scroll-mt-24">
          <h2 className="text-2xl font-bold tracking-tight">
            Terms and Conditions: Research Use Only
          </h2>
          <div className="mt-6 space-y-4 rounded-3xl border border-border/60 bg-secondary/40 p-8 text-sm leading-relaxed text-foreground/90">
            <p>
              All products sold by Trusted-pep are intended strictly for laboratory and
              research use. They are not drugs, supplements, cosmetics, or food, and they are
              not intended to diagnose, treat, cure, or prevent any disease. Nothing on this
              site is for human or animal consumption.
            </p>
            <p>
              By placing an order you confirm that you are at least 21 years of age, that you
              have a legitimate research purpose for these materials, and that you will handle,
              store, and dispose of them responsibly and in line with all applicable laws and
              institutional guidelines in your area.
            </p>
            <p>
              Compounds are sold individually and do not include research supplies such as
              bacteriostatic water or syringes. Most products ship as lyophilized powder and
              require reconstitution before use. You are solely responsible for the safe and
              lawful use of anything purchased here.
            </p>
            <p>
              Because these are sensitive research materials, all sales are final once an order
              has shipped. If a package arrives damaged or there is an error with your order,
              contact us promptly and we will make it right.
            </p>
          </div>
        </section>

        {/* CTA */}
        <div className="mt-12 rounded-3xl border border-border/60 bg-card p-8 text-center">
          <h2 className="text-xl font-bold">Need a hand with an order?</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Our team is happy to help with payment, shipping, or product questions. Send us a
            message and we will get back to you.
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
