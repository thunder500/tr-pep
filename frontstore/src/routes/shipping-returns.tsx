import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/storefront/site-header";
import { SiteFooter } from "@/storefront/site-footer";

export const Route = createFileRoute("/shipping-returns")({
  head: () => ({
    meta: [
      { title: "Shipping and Refund Policy | Trusted-pep" },
      {
        name: "description",
        content:
          "Trusted-pep shipping and refund policy. US shipping only, adult signature on first orders, discreet packaging, and our documented refund and chargeback policy.",
      },
    ],
  }),
  component: ShippingReturnsRoute,
});

const UPDATED = "July 6, 2026";

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold tracking-tight text-foreground">
        {n}. {title}
      </h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

function ShippingReturnsRoute() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground font-display">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Legal</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">
          Shipping and Refund Policy
        </h1>
        <p className="mt-3 text-xs uppercase tracking-wider text-muted-foreground">
          Last updated: {UPDATED}
        </p>

        <h2 className="mt-10 text-2xl font-bold tracking-tight">Shipping</h2>

        <Section n={1} title="Processing and handling time">
          <p>
            Orders are packed and handled within about 48 hours of confirmed payment. Weekends and
            holidays may add a little time. Once your order ships we email tracking to the address
            you used at checkout.
          </p>
        </Section>

        <Section n={2} title="United States shipping only">
          <p>
            We ship within the United States only. We do not ship to international addresses and we
            do not ship to PO boxes. Orders must be sent to a valid US street address.
          </p>
        </Section>

        <Section n={3} title="Adult signature required">
          <p>
            All first-time customer orders require an adult signature (21 or older) upon delivery.
            This confirms the recipient meets our eligibility requirements.
          </p>
        </Section>

        <Section n={4} title="Address screening">
          <p>
            Because our products are for laboratory research only, we screen shipping destinations.
            We do not ship to pharmacies, medical spas, weight loss clinics, hormone or TRT clinics,
            gyms, or college dormitories. We reserve the right to flag, hold, or cancel any order
            whose destination is inconsistent with research use.
          </p>
        </Section>

        <Section n={5} title="Discreet packaging and cost">
          <p>
            All orders ship in plain, discreet packaging with tracked delivery. Shipping is a flat
            $15 per order, with free shipping on orders over $300. Every shipment includes a
            research-use-only notice on the packing slip.
          </p>
        </Section>

        <h2 className="mt-12 text-2xl font-bold tracking-tight">Refunds and chargebacks</h2>

        <Section n={6} title="All sales final once shipped">
          <p>
            Because these are sensitive research materials, all sales are final once an order has
            shipped. We cannot accept returns of shipped products for reasons of safety and
            integrity.
          </p>
        </Section>

        <Section n={7} title="Damaged, missing, or incorrect orders">
          <p>
            If your package arrives damaged, or if an item is missing or incorrect, contact us
            within 7 days of delivery at{" "}
            <a href="mailto:support@trusted-pep.com" className="text-primary hover:underline">
              support@trusted-pep.com
            </a>{" "}
            with your order number and photos where possible. We will review and, where warranted,
            replace the item or issue a refund for the affected item.
          </p>
        </Section>

        <Section n={8} title="Order cancellations">
          <p>
            If you need to cancel, contact us before your order ships. Once an order has shipped it
            cannot be cancelled. Orders that we decline or cancel before shipping are refunded in
            full.
          </p>
        </Section>

        <Section n={9} title="Chargebacks">
          <p>
            If you have a concern with a charge, please contact us first so we can resolve it
            quickly. Filing a chargeback without contacting us delays resolution. Fraudulent
            chargebacks on delivered orders may result in a permanent ban and collection of the
            amount owed. This policy does not affect your legitimate rights as a cardholder.
          </p>
        </Section>

        <div className="mt-12 rounded-3xl border border-border/60 bg-card p-8 text-center">
          <h2 className="text-xl font-bold">Question about an order?</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Reach out with your order number and we will help with shipping, delivery, or a refund.
          </p>
          <Link
            to="/contact"
            className="mt-6 inline-block rounded-full bg-primary px-7 py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90"
          >
            Contact Us
          </Link>
        </div>

        <div className="mt-8 rounded-3xl border border-border/60 bg-secondary/40 p-6 text-center text-sm text-muted-foreground">
          For research and laboratory use only. Not for human or animal consumption.
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
