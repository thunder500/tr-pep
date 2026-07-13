// Client-side voucher storage. A voucher arrives via the landing-page link
// (?voucher=CODE), is validated server-side, then kept in localStorage so it
// survives navigation and applies at checkout. The stored percent is only for
// display; the server always re-validates and decides what is charged.
export type StoredVoucher = { code: string; percent: number };

const KEY = "tp_voucher";

export function getStoredVoucher(): StoredVoucher | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (v && typeof v.code === "string" && typeof v.percent === "number" && v.percent > 0) {
      return { code: v.code, percent: v.percent };
    }
  } catch {
    /* ignore malformed value */
  }
  return null;
}

export function setStoredVoucher(v: StoredVoucher): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* storage unavailable; voucher just will not persist */
  }
}

export function clearStoredVoucher(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
