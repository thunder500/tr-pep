import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { trackAddToCart } from "@/lib/pixel";

export type CartItem = {
  slug: string;
  name: string;
  variant: string;
  price: number;
  qty: number;
};

type CartContextValue = {
  items: CartItem[];
  count: number;
  total: number;
  addItem: (item: Omit<CartItem, "qty">, qty: number) => void;
  updateQty: (slug: string, variant: string, qty: number) => void;
  removeItem: (slug: string, variant: string) => void;
  clear: () => void;
  // Slide-out drawer state. addItem auto-opens the drawer.
  open: boolean;
  openCart: () => void;
  closeCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within <CartProvider>");
  return ctx;
}

const KEY = "tp-cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [open, setOpen] = useState(false);
  const openCart = () => setOpen(true);
  const closeCart = () => setOpen(false);

  // hydrate from localStorage on the client only (avoids SSR mismatch)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      /* ignore */
    }
  }, [items]);

  const addItem: CartContextValue["addItem"] = (item, qty) => {
    // Meta Pixel: value only, no product identifiers.
    trackAddToCart(item.price * qty);
    setItems((prev) => {
      const idx = prev.findIndex((p) => p.slug === item.slug && p.variant === item.variant);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + qty };
        return next;
      }
      return [...prev, { ...item, qty }];
    });
    setOpen(true);
  };

  const updateQty: CartContextValue["updateQty"] = (slug, variant, qty) => {
    setItems((prev) =>
      prev
        .map((p) => (p.slug === slug && p.variant === variant ? { ...p, qty } : p))
        .filter((p) => p.qty > 0)
    );
  };

  const removeItem: CartContextValue["removeItem"] = (slug, variant) =>
    setItems((prev) => prev.filter((p) => !(p.slug === slug && p.variant === variant)));

  const clear = () => setItems([]);

  const count = items.reduce((s, i) => s + i.qty, 0);
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);

  return (
    <CartContext.Provider
      value={{ items, count, total, addItem, updateQty, removeItem, clear, open, openCart, closeCart }}
    >
      {children}
    </CartContext.Provider>
  );
}
