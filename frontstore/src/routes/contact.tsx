import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { SiteHeader } from "@/storefront/site-header";
import { SiteFooter } from "@/storefront/site-footer";
import { sendContactMessageFn } from "@/server/contact";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact | Trusted-pep" },
      {
        name: "description",
        content:
          "Get in touch with the USA-based Trusted-pep team for product, payment, and research questions.",
      },
    ],
  }),
  component: ContactRoute,
});

const inputClass =
  "w-full rounded-2xl border border-border bg-background/70 px-5 py-3 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none";

const SUPPORT_EMAIL = "support@trusted-pep.com";

function ContactRoute() {
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", message: "" });

  const set =
    (key: keyof typeof form) =>
    (e: { target: { value: string } }) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await sendContactMessageFn({ data: form });
      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send your message. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground font-display">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">
          Get in Touch
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">Contact Us</h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Have a question about a product, your payment, or an order in transit? We are a small,
          USA-based team and we read every message. Send us a note and we will get back to you.
        </p>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_20rem]">
          {/* Contact form */}
          <section className="rounded-3xl border border-border/60 bg-card p-6 md:p-8">
            {sent ? (
              <div className="flex min-h-64 flex-col items-center justify-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-7 w-7"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <h2 className="mt-5 text-2xl font-bold">Thanks, we will get back to you</h2>
                <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                  Your message is on its way. We usually reply within one business day.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setForm({ name: "", email: "", message: "" });
                    setSent(false);
                  }}
                  className="mt-6 rounded-full border border-border bg-secondary px-6 py-2.5 text-sm font-semibold uppercase tracking-wider hover:border-primary"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Name
                  </span>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={set("name")}
                    placeholder="Jane Researcher"
                    className={inputClass}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Email
                  </span>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={set("email")}
                    placeholder="research@yourlab.com"
                    className={inputClass}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Message
                  </span>
                  <textarea
                    required
                    rows={6}
                    value={form.message}
                    onChange={set("message")}
                    placeholder="How can we help?"
                    className={`${inputClass} resize-y`}
                  />
                </label>
                {error && (
                  <p className="rounded-2xl bg-destructive/10 p-3 text-center text-sm text-destructive">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-full bg-primary px-6 py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? "Sending…" : "Send Message"}
                </button>
                <p className="text-center text-xs text-muted-foreground">
                  Please include your order number if your question is about an existing order.
                </p>
              </form>
            )}
          </section>

          {/* Side info */}
          <aside className="space-y-4">
            <div className="rounded-3xl border border-border/60 bg-card p-6">
              <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Email Us
              </h2>
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="mt-3 block text-base font-semibold text-primary hover:underline"
              >
                {SUPPORT_EMAIL}
              </a>
              <p className="mt-2 text-sm text-muted-foreground">
                The fastest way to reach us. We reply within one business day.
              </p>
            </div>

            <div className="rounded-3xl border border-border/60 bg-card p-6">
              <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Where We Are
              </h2>
              <p className="mt-3 text-base font-semibold">USA based</p>
              <p className="mt-2 text-sm text-muted-foreground">
                We ship within the United States and operate on US business hours, Monday
                through Friday.
              </p>
            </div>

            <div className="rounded-3xl border border-border/60 bg-secondary/40 p-6">
              <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Quick Answers
              </h2>
              <p className="mt-3 text-sm text-muted-foreground">
                Many questions about payment, shipping, and storage are already covered on our
                FAQ and Support pages.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  to="/faq"
                  className="rounded-full border border-border bg-background/60 px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:border-primary"
                >
                  FAQ
                </Link>
                <Link
                  to="/support"
                  className="rounded-full border border-border bg-background/60 px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:border-primary"
                >
                  Support
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
