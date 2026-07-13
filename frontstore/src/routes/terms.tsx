import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/storefront/site-header";
import { SiteFooter } from "@/storefront/site-footer";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms and Conditions | Trusted-pep" },
      {
        name: "description",
        content:
          "Trusted-pep Terms and Conditions. All products are sold for Research Use Only, not for human or animal consumption. You must be a qualified research professional aged 21 or older.",
      },
    ],
  }),
  component: TermsRoute,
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

function TermsRoute() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground font-display">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Legal</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">
          Terms and Conditions
        </h1>
        <p className="mt-3 text-xs uppercase tracking-wider text-muted-foreground">
          Last updated: {UPDATED}
        </p>

        <div className="mt-8 rounded-3xl border border-destructive/40 bg-destructive/5 p-6 text-sm leading-relaxed text-foreground/90">
          <p className="font-semibold text-foreground">
            All products sold on this website are for Research Use Only.
          </p>
          <p className="mt-2">
            To continue you confirm that you are a qualified research professional aged 21 or
            older, and that every product you purchase is for laboratory research use only. Our
            products are not for human or animal consumption. By creating an account, placing an
            order, or otherwise using this website you agree to these Terms and Conditions in full.
          </p>
        </div>

        <Section n={1} title="Research Use Only">
          <p>
            Every compound, chemical, and material offered by Trusted-pep is sold strictly for
            in vitro laboratory research and scientific study. Nothing sold here is a drug, a
            dietary supplement, a cosmetic, a food, or a medical device. Products are not intended
            for and must never be used for human or animal consumption of any kind, including
            ingestion, injection, inhalation, or topical application to a person or animal.
          </p>
        </Section>

        <Section n={2} title="No medical or therapeutic use">
          <p>
            Our products are not intended to diagnose, treat, cure, mitigate, or prevent any
            disease or medical condition. No information on this website constitutes medical
            advice, dosing guidance, or a therapeutic claim, and none should be interpreted that
            way. You may not use any product purchased from Trusted-pep in the diagnosis,
            treatment, cure, or prevention of any condition in humans or animals.
          </p>
        </Section>

        <Section n={3} title="Eligibility and qualified professional status">
          <p>
            You must be at least 21 years of age to browse, register, or purchase. By using this
            website you represent and warrant that you are a qualified research professional, or
            are purchasing on behalf of a qualified research institution or organization, and that
            you have the training, facilities, and authority to handle research chemicals safely
            and lawfully.
          </p>
        </Section>

        <Section n={4} title="Acknowledgment and electronic signature">
          <p>
            Before an account is created and again at checkout, you are required to acknowledge and
            agree to these Terms electronically. Clicking "I Agree", checking the acknowledgment
            box, or completing a purchase constitutes your binding electronic signature and
            confirms that you accept every term on this page. You also confirm the research-only
            purpose of your purchase at that time.
          </p>
        </Section>

        <Section n={5} title="Field of qualified research">
          <p>
            At account setup and at checkout you are required to identify your field of qualified
            research. This is a required field and cannot be skipped. Example fields include
            pharmacology and drug discovery, biochemistry and molecular biology, academic
            research, contract research organization (CRO) work, and analytical chemistry
            laboratory work. The field you select is recorded and stored with your order.
          </p>
        </Section>

        <Section n={6} title="Prohibited conduct">
          <p>You agree that you will not:</p>
          <ul className="ml-5 list-disc space-y-1">
            <li>use, resell, or supply any product for human or animal consumption;</li>
            <li>
              represent, market, or describe any product as suitable for human use, self
              administration, or any therapeutic purpose;
            </li>
            <li>request or rely on dosing, administration, or protocol guidance from us; or</li>
            <li>use the products in any manner that violates applicable law or regulation.</li>
          </ul>
          <p>
            We reserve the right to refuse or cancel any order and to permanently ban any customer
            who indicates an intent to use our products for human consumption or any non-research
            purpose.
          </p>
        </Section>

        <Section n={7} title="Product information">
          <p>
            Product pages contain chemical and scientific information only, such as compound
            identity, purity, and storage conditions. We make no representation that any product is
            fit for any purpose other than laboratory research. You are solely responsible for
            determining the suitability of a product for your intended research and for its safe,
            lawful handling, storage, and disposal.
          </p>
        </Section>

        <Section n={8} title="Orders, pricing, and payment">
          <p>
            All prices are shown in US dollars. Placing an order is an offer to purchase, which we
            may accept or decline. We recompute every order total on our own servers, so the amount
            charged is always based on our published prices and any active promotion at the time of
            purchase. Payment is processed through our authorized payment channels. You are
            responsible for providing accurate billing and shipping information.
          </p>
        </Section>

        <Section n={9} title="Shipping and returns">
          <p>
            Shipping, delivery, and our refund policy are described on our{" "}
            <Link to="/shipping-returns" className="text-primary hover:underline">
              Shipping and Refund Policy
            </Link>{" "}
            page, which forms part of these Terms.
          </p>
        </Section>

        <Section n={10} title="Indemnification">
          <p>
            You agree to indemnify, defend, and hold harmless Trusted-pep, its owners, officers,
            employees, and suppliers from and against any and all claims, liabilities, damages,
            losses, costs, and expenses, including reasonable legal fees, arising out of or related
            to your purchase, handling, storage, use, or misuse of any product, or your breach of
            these Terms. This includes any claim arising from human or animal exposure to a product
            purchased from us.
          </p>
        </Section>

        <Section n={11} title="Disclaimer of warranties and limitation of liability">
          <p>
            Products are provided "as is" for research use only, without warranty of any kind,
            whether express or implied, including any implied warranty of merchantability or
            fitness for a particular purpose. To the fullest extent permitted by law, Trusted-pep
            is not liable for any indirect, incidental, special, or consequential damages, and our
            total liability for any claim is limited to the amount you paid for the product giving
            rise to the claim.
          </p>
        </Section>

        <Section n={12} title="Governing law">
          <p>
            These Terms are governed by the laws of the United States and the state in which
            Trusted-pep is established, without regard to conflict of law principles. Any dispute
            will be resolved in the courts located there.
          </p>
        </Section>

        <Section n={13} title="Changes to these Terms">
          <p>
            We may update these Terms from time to time. The version posted on this page with the
            current effective date governs your use of the website. Continued use after an update
            means you accept the revised Terms.
          </p>
        </Section>

        <Section n={14} title="Contact">
          <p>
            Questions about these Terms can be sent to{" "}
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
