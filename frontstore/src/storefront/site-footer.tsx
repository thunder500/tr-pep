import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import brandMark from "@/assets/brand-mark.png";

export function SiteFooter() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const scrollToShop = () => {
    if (pathname === "/") {
      document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" });
    } else {
      navigate({ to: "/" });
      setTimeout(() => {
        document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" });
      }, 250);
    }
  };

  return (
    <footer className="border-t border-border/60 bg-background">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="flex items-center gap-2.5">
            <img src={brandMark} alt="" className="h-11 w-auto" />
            <span className="text-2xl font-extrabold tracking-tight text-foreground">
              Trusted-<span className="text-primary">Pep</span>
            </span>
          </div>
          <p className="mt-4 max-w-xs text-sm text-muted-foreground">
            High-purity research peptides for the modern lab. For research use only. Not for
            human consumption.
          </p>
        </div>

        <div>
          <h4 className="text-sm font-bold uppercase tracking-wider text-foreground">Shop</h4>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li>
              <button type="button" onClick={scrollToShop} className="hover:text-primary">
                All Compounds
              </button>
            </li>
            <li>
              <button type="button" onClick={scrollToShop} className="hover:text-primary">
                New Arrivals
              </button>
            </li>
            <li>
              <button type="button" onClick={scrollToShop} className="hover:text-primary">
                Best Sellers
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-bold uppercase tracking-wider text-foreground">Support</h4>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link to="/faq" className="hover:text-primary">
                FAQ
              </Link>
            </li>
            <li>
              <Link to="/coa" className="hover:text-primary">
                Test Results
              </Link>
            </li>
            <li>
              <Link to="/support" className="hover:text-primary">
                Support
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-primary">
                Contact
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-bold uppercase tracking-wider text-foreground">Company</h4>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link to="/terms" className="hover:text-primary">
                Terms and Conditions
              </Link>
            </li>
            <li>
              <Link to="/privacy" className="hover:text-primary">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link to="/shipping-returns" className="hover:text-primary">
                Shipping and Refunds
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-primary">
                About and Business Info
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-border/60">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Trusted-pep. All rights reserved.</p>
          <p>
            For research and laboratory use only. Not for human or animal consumption. Must be a
            qualified research professional aged 21 or older to purchase.
          </p>
        </div>
      </div>
    </footer>
  );
}
