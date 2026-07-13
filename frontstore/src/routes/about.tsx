import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/storefront/site-header";
import { SiteFooter } from "@/storefront/site-footer";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About and Business Information | Trusted-pep" },
      {
        name: "description",
        content:
          "Who Trusted-pep is, how to reach us, and our commitment to research-use-only compliance. For research and laboratory use only.",
      },
    ],
  }),
  component: AboutRoute,
});

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-border/60 py-4 last:border-0 sm:flex-row sm:items-baseline sm:gap-6">
      <dt className="w-48 shrink-0 text-sm font-semibold uppercase tracking-wider text-foreground">
        {label}
      </dt>
      <dd className="text-sm text-muted-foreground">{children}</dd>
    </div>
  );
}

function AboutRoute() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground font-display">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Company</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">
          About and Business Information
        </h1>

        <p className="mt-6 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Trusted-pep is a supplier of high-purity research compounds for the laboratory and
          scientific research community. Every product we sell is for research and laboratory use
          only. Our products are not drugs, supplements, or food, and they are not for human or
          animal consumption. We serve qualified research professionals aged 21 and older.
        </p>

        <section className="mt-10 rounded-3xl border border-border/60 bg-card p-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground">Business details</h2>
          <dl className="mt-4">
            <InfoRow label="Business name">Trusted-pep</InfoRow>
            <InfoRow label="What we do">
              Supplier of research-use-only peptides and chemical compounds for laboratory study.
            </InfoRow>
            <InfoRow label="Support email">
              <a href="mailto:support@trusted-pep.com" className="text-primary hover:underline">
                support@trusted-pep.com
              </a>
            </InfoRow>
            <InfoRow label="Website">
              <a href="https://www.trusted-pep.com" className="text-primary hover:underline">
                www.trusted-pep.com
              </a>
            </InfoRow>
            <InfoRow label="Support hours">
              Monday to Friday, 9:00 AM to 5:00 PM (US business hours). We reply to messages as
              quickly as we can.
            </InfoRow>
            <InfoRow label="Mailing address">
              Available on request. Contact support for our registered business mailing address.
            </InfoRow>
          </dl>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-bold tracking-tight text-foreground">Payments</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Card payments are handled through a licensed merchant payment processor that performs
            standard verification checks. We recompute every order total on our own servers, so you
            are always charged our published price and any active promotion. We never store full
            card numbers on our servers.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Our compliance commitment
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            We take research-use-only compliance seriously. Product pages carry chemical and
            scientific information only, with no health claims and no dosing guidance. Each product
            is backed by a batch-specific Certificate of Analysis. Our support team never provides
            dosing or administration advice. We ship within the United States only, screen shipping
            destinations, and require an adult signature on first orders.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            For the full details, see our{" "}
            <Link to="/terms" className="text-primary hover:underline">
              Terms and Conditions
            </Link>
            ,{" "}
            <Link to="/privacy" className="text-primary hover:underline">
              Privacy Policy
            </Link>
            , and{" "}
            <Link to="/shipping-returns" className="text-primary hover:underline">
              Shipping and Refund Policy
            </Link>
            .
          </p>
        </section>

        <div className="mt-12 rounded-3xl border border-border/60 bg-card p-8 text-center">
          <h2 className="text-xl font-bold">Need to reach us?</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Send us a message and our team will get back to you.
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
