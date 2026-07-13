import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/storefront/site-header";
import { SiteFooter } from "@/storefront/site-footer";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy | Trusted-pep" },
      {
        name: "description",
        content:
          "How Trusted-pep collects, uses, protects, and retains your information. For research use only.",
      },
    ],
  }),
  component: PrivacyRoute,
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

function PrivacyRoute() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground font-display">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Legal</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">Privacy Policy</h1>
        <p className="mt-3 text-xs uppercase tracking-wider text-muted-foreground">
          Last updated: {UPDATED}
        </p>

        <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
          This Privacy Policy explains what information Trusted-pep collects, how we use and protect
          it, and the choices you have. By using this website you agree to the practices described
          here.
        </p>

        <Section n={1} title="Information we collect">
          <p>We collect only what we need to process orders and run the site:</p>
          <ul className="ml-5 list-disc space-y-1">
            <li>
              <strong className="text-foreground/90">Account details:</strong> name, email address,
              and login method when you create an account.
            </li>
            <li>
              <strong className="text-foreground/90">Order details:</strong> shipping address,
              phone number, the items you order, and your selected field of qualified research.
            </li>
            <li>
              <strong className="text-foreground/90">Payment confirmation:</strong> the payment
              method you choose and confirmation that payment was received. We do not store full
              card numbers on our servers.
            </li>
            <li>
              <strong className="text-foreground/90">Messages:</strong> anything you send us through
              contact forms, the account inbox, or support.
            </li>
            <li>
              <strong className="text-foreground/90">Usage data:</strong> basic technical
              information such as browser type and pages visited, collected through cookies and
              analytics.
            </li>
          </ul>
        </Section>

        <Section n={2} title="How we use your information">
          <p>We use your information to:</p>
          <ul className="ml-5 list-disc space-y-1">
            <li>process, fulfill, and ship your orders;</li>
            <li>confirm your eligibility and record your research field with each order;</li>
            <li>send order confirmations, tracking, and support replies;</li>
            <li>detect and prevent fraud, abuse, and prohibited use; and</li>
            <li>meet our legal, tax, and compliance obligations.</li>
          </ul>
        </Section>

        <Section n={3} title="Payment information">
          <p>
            Payments are handled through our authorized payment channels. Sensitive payment data is
            processed by the payment provider under their own security standards. We receive only
            the information needed to confirm and reconcile your order, such as the amount, the
            method, and confirmation of receipt.
          </p>
        </Section>

        <Section n={4} title="Cookies and analytics">
          <p>
            We use cookies and similar technologies to keep the site working, remember your cart,
            and understand how the site is used. We may use analytics and advertising measurement
            tools that record page views and conversions. These tools receive numeric and technical
            values only. We do not send product names or health-related details to third-party
            marketing tools. You can control cookies through your browser settings.
          </p>
        </Section>

        <Section n={5} title="How we share information">
          <p>
            We do not sell your personal information. We share it only with service providers who
            help us operate, such as our hosting, database, payment, and shipping partners, and only
            as needed to provide their service. We may also disclose information when required by
            law or to protect our rights, safety, and property.
          </p>
        </Section>

        <Section n={6} title="Data retention and record keeping">
          <p>
            We keep order records, including your selected field of qualified research and your
            acknowledgment of our Terms, for as long as needed to fulfill orders and to meet legal,
            accounting, and compliance requirements. We may retain records of prohibited-use
            requests in order to enforce our policies.
          </p>
        </Section>

        <Section n={7} title="Security">
          <p>
            We use reasonable technical and organizational measures to protect your information,
            including encrypted connections and access controls. No method of transmission or
            storage is completely secure, so we cannot guarantee absolute security.
          </p>
        </Section>

        <Section n={8} title="Your choices">
          <p>
            You can review and update your account details after signing in, and you can ask us to
            access, correct, or delete your personal information by contacting us. Some information
            must be retained where the law or our compliance obligations require it.
          </p>
        </Section>

        <Section n={9} title="Age restriction">
          <p>
            This website is intended only for qualified research professionals aged 21 or older. We
            do not knowingly collect information from anyone under 21. If you believe someone under
            21 has provided information, contact us and we will remove it.
          </p>
        </Section>

        <Section n={10} title="Contact">
          <p>
            Questions about this Privacy Policy can be sent to{" "}
            <a href="mailto:support@trusted-pep.com" className="text-primary hover:underline">
              support@trusted-pep.com
            </a>
            . See our{" "}
            <Link to="/about" className="text-primary hover:underline">
              business information
            </Link>{" "}
            page for more ways to reach us.
          </p>
        </Section>

        <div className="mt-12 rounded-3xl border border-border/60 bg-secondary/40 p-6 text-center text-sm text-muted-foreground">
          For research use only. Not for human or animal consumption. You must be a qualified
          research professional aged 21 or older to purchase.
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
