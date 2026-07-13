import { useEffect, useState } from "react";
import { validateVoucherFn } from "@/server/vouchers";
import { getStoredVoucher, setStoredVoucher, type StoredVoucher } from "./voucher";

// Site-wide banner. Captures ?voucher=CODE from the landing-page link, validates
// it server-side, stores it for checkout, and shows the customer their discount.
// Renders nothing on the server / first paint (state starts null) so there is no
// hydration mismatch.
export function VoucherBanner() {
  const [voucher, setVoucher] = useState<StoredVoucher | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("voucher");
    if (code) {
      validateVoucherFn({ data: { code } })
        .then((v) => {
          if (v) {
            setStoredVoucher(v);
            setVoucher(v);
          }
        })
        .catch(() => {})
        .finally(() => {
          // Strip ?voucher= so refreshes and shared URLs stay clean.
          params.delete("voucher");
          const qs = params.toString();
          const url =
            window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash;
          window.history.replaceState({}, "", url);
        });
    } else {
      setVoucher(getStoredVoucher());
    }
  }, []);

  if (!voucher || dismissed) return null;
  return (
    <div className="relative z-40 bg-primary px-10 py-2 text-center text-sm font-semibold text-primary-foreground">
      🎉 {voucher.percent}% OFF applied. Your discount comes off automatically at
      checkout. Code {voucher.code}.
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss"
        className="absolute right-3 top-1/2 -translate-y-1/2 text-primary-foreground/80 hover:text-primary-foreground"
      >
        ✕
      </button>
    </div>
  );
}
