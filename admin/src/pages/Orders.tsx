import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { ProductVial } from "../components/product-vial";
import {
  listOrders,
  getOrderItems,
  updateOrderStatus,
  updateOrderTracking,
  saveOrderNotes,
  fmt,
} from "../lib/api";
import type { Order, OrderItem, OrderStatus } from "../lib/types";
import { exportCsv } from "../lib/csv";

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Pending payment",
  paid: "Paid",
  shipped: "Shipped",
  cancelled: "Cancelled",
  completed: "Completed",
};

const PAYMENT_LABEL: Record<string, string> = {
  stripe: "Stripe",
  zelle: "Zelle",
  cashapp: "Cash App",
  crypto: "Crypto",
};
const paymentLabel = (m: string) => PAYMENT_LABEL[m] ?? m;

const STATUS_BADGE: Record<OrderStatus, string> = {
  pending_payment: "bg-amber-100 text-amber-700",
  paid: "bg-blue-100 text-blue-700",
  shipped: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-red-100 text-red-700",
  completed: "bg-teal-100 text-teal-700",
};

function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

const fmtDate = (s: string) =>
  new Date(s).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Order | null>(null);
  const [filter, setFilter] = useState<OrderStatus | "all">("all");

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listOrders();
      setOrders(data);
      setSelected((prev) => (prev ? data.find((o) => o.id === prev.id) ?? null : null));
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <div className="text-slate-500">Loading…</div>;

  const FILTER_TABS: { key: OrderStatus | "all"; label: string }[] = [
    { key: "all", label: "All" },
    { key: "pending_payment", label: "Pending payment" },
    { key: "paid", label: "Need to ship" },
    { key: "shipped", label: "Shipped" },
    { key: "completed", label: "Completed" },
    { key: "cancelled", label: "Cancelled" },
  ];
  const visible = filter === "all" ? orders : orders.filter((o) => o.status === filter);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Orders</h1>
        <button
          onClick={() => {
            const rows = orders.map((o) => ({
              order_number: o.order_number,
              created_at: o.created_at,
              status: o.status,
              customer_email: o.customer_email,
              customer_name: o.customer_name,
              payment_method: o.payment_method,
              total: o.total,
              tracking_number: o.tracking_number ?? "",
            }));
            exportCsv("orders.csv", rows);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Export CSV
        </button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTER_TABS.map((t) => {
          const n = t.key === "all" ? orders.length : orders.filter((o) => o.status === t.key).length;
          const active = filter === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${
                active
                  ? "bg-emerald-600 text-white"
                  : "border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.label}
              {n > 0 ? ` (${n})` : ""}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Order #</th>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Date</th>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Customer</th>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Payment</th>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Total</th>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  {orders.length === 0 ? "No orders yet." : "No orders in this filter."}
                </td>
              </tr>
            ) : (
              visible.map((o) => (
                <tr
                  key={o.id}
                  onClick={() => setSelected(o)}
                  tabIndex={0}
                  role="button"
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(o); } }}
                  className="cursor-pointer hover:bg-slate-50"
                >
                  <td className="px-4 py-3 font-medium text-slate-900">{o.order_number}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {fmtDate(o.created_at)}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{o.customer_email}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {paymentLabel(o.payment_method)}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">{fmt(o.total)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={o.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <OrderDetail order={selected} onClose={() => setSelected(null)} onChanged={load} />
      )}
    </div>
  );
}

function OrderDetail({
  order,
  onClose,
  onChanged,
}: {
  order: Order;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [items, setItems] = useState<OrderItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState(order.notes ?? "");
  const [savingNotes, setSavingNotes] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState(order.tracking_number ?? "");
  const [savingTracking, setSavingTracking] = useState(false);

  useEffect(() => {
    setNotes(order.notes ?? "");
    setTrackingNumber(order.tracking_number ?? "");
  }, [order.id, order.notes, order.tracking_number]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    setItemsLoading(true);
    setError(null);
    getOrderItems(order.id)
      .then((data) => {
        if (active) setItems(data);
      })
      .catch((e: unknown) => {
        if (active) setError((e as Error).message);
      })
      .finally(() => {
        if (active) setItemsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [order.id]);

  const act = async (status: OrderStatus) => {
    setBusy(true);
    setError(null);
    try {
      await updateOrderStatus(order.id, status);
      await onChanged();
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const actShip = async () => {
    setBusy(true);
    setError(null);
    try {
      const tn = trackingNumber.trim();
      if (tn) {
        await updateOrderTracking(order.id, tn);
      }
      await updateOrderStatus(order.id, "shipped");
      await onChanged();
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTracking = async () => {
    setSavingTracking(true);
    setError(null);
    try {
      await updateOrderTracking(order.id, trackingNumber.trim());
      await onChanged();
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setSavingTracking(false);
    }
  };

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    setError(null);
    try {
      await saveOrderNotes(order.id, notes);
      await onChanged();
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setSavingNotes(false);
    }
  };

  const btn =
    "rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-60";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      onClick={onClose}
    >
      <div
        className="h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <div className="text-xl font-bold text-slate-900">{order.order_number}</div>
            <div className="mt-1 flex items-center gap-2">
              <StatusBadge status={order.status} />
              <span className="text-xs text-slate-500">{fmtDate(order.created_at)}</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        {/* Actions */}
        <div className="mb-6 flex flex-wrap gap-2">
          {order.status === "pending_payment" && (
            <button
              onClick={() => act("paid")}
              disabled={busy}
              className={`${btn} bg-blue-600 hover:bg-blue-700`}
            >
              Mark Paid
            </button>
          )}
          {order.status === "paid" && (
            <button
              onClick={actShip}
              disabled={busy}
              className={`${btn} bg-emerald-600 hover:bg-emerald-700`}
            >
              Mark Shipped
            </button>
          )}
          {order.status === "shipped" && (
            <button
              onClick={() => act("completed")}
              disabled={busy}
              className={`${btn} bg-teal-600 hover:bg-teal-700`}
            >
              Mark Delivered
            </button>
          )}
          {(order.status === "pending_payment" || order.status === "paid") && (
            <button
              onClick={() => act("cancelled")}
              disabled={busy}
              className={`${btn} bg-red-600 hover:bg-red-700`}
            >
              Cancel order
            </button>
          )}
        </div>

        {/* Line items */}
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Items</h2>
          {itemsLoading ? (
            <div className="text-slate-500">Loading…</div>
          ) : items.length === 0 ? (
            <p className="text-sm text-slate-500">No items.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200">
                <tr>
                  <th className="py-2 pr-2"></th>
                  <th className="py-2 text-left font-medium text-slate-700">Product</th>
                  <th className="py-2 text-left font-medium text-slate-700">Variant</th>
                  <th className="py-2 text-right font-medium text-slate-700">Qty</th>
                  <th className="py-2 text-right font-medium text-slate-700">Unit</th>
                  <th className="py-2 text-right font-medium text-slate-700">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((it) => (
                  <tr key={it.id}>
                    <td className="py-2 pr-2">
                      <ProductVial name={it.product_name} dose={it.variant} className="h-12 w-12 rounded border border-slate-200 bg-white" />
                    </td>
                    <td className="py-2 text-slate-900">{it.product_name}</td>
                    <td className="py-2 text-slate-600">{it.variant}</td>
                    <td className="py-2 text-right text-slate-600">{it.qty}</td>
                    <td className="py-2 text-right text-slate-600">{fmt(it.unit_price)}</td>
                    <td className="py-2 text-right text-slate-900">{fmt(it.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className="mt-4 space-y-1 border-t border-slate-200 pt-3 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{fmt(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Shipping</span>
              <span>{fmt(order.shipping_fee)}</span>
            </div>
            <div className="flex justify-between font-semibold text-slate-900">
              <span>Total</span>
              <span>{fmt(order.total)}</span>
            </div>
          </div>
        </div>

        {/* Customer + shipping */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-2 text-sm font-semibold text-slate-900">Customer</h2>
            <div className="space-y-1 text-sm text-slate-600">
              <div className="text-slate-900">{order.customer_name}</div>
              <div>{order.customer_email}</div>
              {order.customer_phone && <div>{order.customer_phone}</div>}
              <div className="pt-1">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                  {paymentLabel(order.payment_method)}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-2 text-sm font-semibold text-slate-900">Shipping address</h2>
            <div className="space-y-0.5 text-sm text-slate-600">
              <div>{order.shipping_address1}</div>
              {order.shipping_address2 && <div>{order.shipping_address2}</div>}
              <div>
                {order.shipping_city}, {order.shipping_state} {order.shipping_zip}
              </div>
              <div>{order.shipping_country}</div>
            </div>
          </div>
        </div>

        {/* Tracking number */}
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-2 text-sm font-semibold text-slate-900">Tracking number</h2>
          {order.tracking_number && (
            <p className="mb-2 text-xs text-slate-500">
              Current: <span className="font-medium text-slate-700">{order.tracking_number}</span>
            </p>
          )}
          <div className="flex gap-2">
            <input
              type="text"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              placeholder="Enter carrier tracking number..."
            />
            <button
              onClick={handleSaveTracking}
              disabled={savingTracking}
              className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingTracking ? "Saving..." : "Save"}
            </button>
          </div>
        </div>

        {/* Admin notes */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-2 text-sm font-semibold text-slate-900">Admin notes</h2>
          <textarea
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Internal notes (not visible to the customer)…"
          />
          <div className="mt-2 flex justify-end">
            <button
              onClick={handleSaveNotes}
              disabled={savingNotes}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {savingNotes ? "Saving…" : "Save notes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
