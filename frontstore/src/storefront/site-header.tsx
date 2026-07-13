import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ShoppingCart } from "lucide-react";
import brandMark from "@/assets/brand-mark.png";
import { useCart } from "@/storefront/cart";
import { useAuth } from "@customer";

export function SiteHeader() {
  const { count, openCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const handleShop = () => {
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
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-4">
        <Link to="/" className="flex items-center gap-2.5">
          <img src={brandMark} alt="" className="h-10 w-auto" />
          <span className="text-xl font-extrabold tracking-tight text-foreground">
            Trusted-<span className="text-primary">Pep</span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium uppercase tracking-wide text-foreground/80">
          <button
            type="button"
            onClick={handleShop}
            className="uppercase tracking-wide transition-colors hover:text-primary"
          >
            Shop
          </button>
          <Link to="/faq" className="transition-colors hover:text-primary">
            FAQ
          </Link>
          <Link to="/contact" className="transition-colors hover:text-primary">
            Contact
          </Link>
          <Link to="/coa" className="ml-8 transition-colors hover:text-primary">
            Test Results
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <Link to="/account" aria-label="Account"
              className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-3 py-1.5 text-sm font-semibold uppercase tracking-wide transition-colors hover:border-primary">
              {user.user_metadata?.avatar_url ? (
                <img src={user.user_metadata.avatar_url as string} alt="" className="h-7 w-7 rounded-full object-cover" />
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                  {(user.email ?? "?")[0]?.toUpperCase()}
                </span>
              )}
              <span className="hidden sm:inline">Account</span>
            </Link>
          ) : (
            <Link to="/account"
              className="rounded-full border border-border bg-secondary px-4 py-2 text-sm font-semibold uppercase tracking-wide transition-colors hover:border-primary">
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={openCart}
            aria-label="Cart"
            className="relative inline-flex items-center justify-center rounded-full border border-border bg-secondary p-2.5 transition-colors hover:border-primary"
          >
            <ShoppingCart className="h-5 w-5" />
            {count > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold leading-none text-primary-foreground">
                {count}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
