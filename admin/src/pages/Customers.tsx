import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { listOrders, listProfiles, fmt } from "../lib/api";
import type { Order, OrderStatus, Profile, ProfileAddress } from "../lib/types";
import { exportCsv } from "../lib/csv";

type LoginType = "Google" | "Email" | "Guest";

type Customer = {
  email: string;
  name: string;
  phone: string | null;
  type: "Registered" | "Guest";
  login: LoginType;
  ordersCount: number;
  totalSpent: number;
  lastOrder: string;
  latestShipping: {
    address1: string;
    address2: string | null;
    city: string;
    state: string;
    zip: string;
    country: string;
  };
  addresses: ProfileAddress[];
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Pending payment",
  paid: "Paid",
  shipped: "Shipped",
  cancelled: "Cancelled",
  completed: "Completed",
};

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

const fmtDate = (s: string) => new Date(s).toLocaleDateString();

function deriveCustomers(orders: Order[], profiles: Profile[]): Customer[] {
  const byEmail = new Map<string, Order[]>();
  for (const o of orders) {
    const key = o.customer_email.toLowerCase();
    if (!byEmail.has(key)) byEmail.set(key, []);
    byEmail.get(key)!.push(o);
  }

  const profileByEmail = new Map<string, Profile>();
  for (const p of profiles) if (p.email) profileByEmail.set(p.email.toLowerCase(), p);

  // Union of emails that have orders and emails that have a profile.
  const emails = new Set<string>([...byEmail.keys(), ...profileByEmail.keys()]);
  const customers: Customer[] = [];

  for (const email of emails) {
    const customerOrders = byEmail.get(email) ?? [];
    const profile = profileByEmail.get(email);
    const sorted = [...customerOrders].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    const latest = sorted[0];
    const totalSpent = customerOrders
      .filter((o) => o.status === "paid" || o.status === "shipped")
      .reduce((sum, o) => sum + Number(o.total), 0);

    const login: LoginType = profile
      ? (profile.login_method === "google" ? "Google" : "Email")
      : "Guest";

    customers.push({
      email,
      name: latest?.customer_name ?? profile?.display_name ?? email,
      phone: latest?.customer_phone ?? null,
      type: profile ? "Registered" : "Guest",
      login,
      ordersCount: customerOrders.length,
      totalSpent,
      lastOrder: latest?.created_at ?? profile?.created_at ?? "",
      latestShipping: latest
        ? {
            address1: latest.shipping_address1,
            address2: latest.shipping_address2,
            city: latest.shipping_city,
            state: latest.shipping_state,
            zip: latest.shipping_zip,
            country: latest.shipping_country,
          }
        : { address1: "", address2: null, city: "", state: "", zip: "", country: "" },
      addresses: profile?.addresses ?? [],
    });
  }

  customers.sort(
    (a, b) => new Date(b.lastOrder || 0).getTime() - new Date(a.lastOrder || 0).getTime()
  );
  return customers;
}

const TYPE_BADGE = {
  Registered: "bg-emerald-100 text-emerald-700",
  Guest: "bg-slate-100 text-slate-700",
} as const;

export function Customers() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Customer | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([listOrders(), listProfiles()])
      .then(([o, p]) => { setOrders(o); setProfiles(p); })
      .catch((e: unknown) => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-slate-500">Loading…</div>;

  const customers = deriveCustomers(orders, profiles);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Customers</h1>
        <button
          onClick={() => {
            const rows = customers.map((c) => ({
              name: c.name,
              email: c.email,
              type: c.type,
              ordersCount: c.ordersCount,
              totalSpent: c.totalSpent,
              lastOrder: c.lastOrder,
            }));
            exportCsv("customers.csv", rows);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Export CSV
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Customer</th>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Type</th>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Login</th>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Orders</th>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Total spent</th>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Last order</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {customers.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  No customers yet.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr
                  key={c.email}
                  onClick={() => setSelected(c)}
                  tabIndex={0}
                  role="button"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected(c);
                    }
                  }}
                  className="cursor-pointer hover:bg-slate-50"
                >
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{c.name}</div>
                    <div className="text-slate-500">{c.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${TYPE_BADGE[c.type]}`}
                    >
                      {c.type}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
                      c.login === "Google" ? "bg-blue-100 text-blue-700"
                      : c.login === "Email" ? "bg-violet-100 text-violet-700"
                      : "bg-slate-100 text-slate-700"}`}>
                      {c.login}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{c.ordersCount}</td>
                  <td className="px-4 py-3 text-slate-900">{fmt(c.totalSpent)}</td>
                  <td className="px-4 py-3 text-slate-600">{fmtDate(c.lastOrder)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <CustomerDetail
          customer={selected}
          orders={orders.filter(
            (o) => o.customer_email.toLowerCase() === selected.email
          )}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}

function CustomerDetail({
  customer,
  orders,
  onClose,
}: {
  customer: Customer;
  orders: Order[];
  onClose: () => void;
}) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const sorted = [...orders].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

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
            <div className="text-xl font-bold text-slate-900">{customer.name}</div>
            <div className="mt-1 flex items-center gap-2">
              <span
                className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${TYPE_BADGE[customer.type]}`}
              >
                {customer.type}
              </span>
              <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
                customer.login === "Google" ? "bg-blue-100 text-blue-700"
                : customer.login === "Email" ? "bg-violet-100 text-violet-700"
                : "bg-slate-100 text-slate-700"}`}>
                {customer.login}
              </span>
              <span className="text-xs text-slate-500">{customer.email}</span>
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

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-2 text-sm font-semibold text-slate-900">Details</h2>
            <div className="space-y-1 text-sm text-slate-600">
              <div className="text-slate-900">{customer.name}</div>
              <div>{customer.email}</div>
              {customer.phone && <div>{customer.phone}</div>}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-2 text-sm font-semibold text-slate-900">Latest shipping address</h2>
            <div className="space-y-0.5 text-sm text-slate-600">
              <div>{customer.latestShipping.address1}</div>
              {customer.latestShipping.address2 && (
                <div>{customer.latestShipping.address2}</div>
              )}
              <div>
                {customer.latestShipping.city}, {customer.latestShipping.state}{" "}
                {customer.latestShipping.zip}
              </div>
              <div>{customer.latestShipping.country}</div>
            </div>
          </div>
        </div>

        <div className="mb-4 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-2 text-sm font-semibold text-slate-900">Saved addresses</h2>
          {customer.addresses.length === 0 ? (
            <p className="text-sm text-slate-500">No saved addresses.</p>
          ) : (
            <div className="space-y-3">
              {customer.addresses.map((a, i) => (
                <div key={i} className="rounded-lg border border-slate-100 p-3 text-sm text-slate-600">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900">{a.label}</span>
                    {a.is_default && (
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-medium text-emerald-700">
                        default
                      </span>
                    )}
                  </div>
                  <div>{a.name}</div>
                  <div>{a.address1}{a.address2 ? `, ${a.address2}` : ""}</div>
                  <div>{a.city}, {a.state} {a.zip}, {a.country}</div>
                  {a.phone && <div>{a.phone}</div>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Orders ({orders.length})
          </h2>
          {sorted.length === 0 ? (
            <p className="text-sm text-slate-500">No orders.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200">
                <tr>
                  <th className="py-2 text-left font-medium text-slate-700">Order #</th>
                  <th className="py-2 text-left font-medium text-slate-700">Date</th>
                  <th className="py-2 text-left font-medium text-slate-700">Status</th>
                  <th className="py-2 text-right font-medium text-slate-700">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.map((o) => (
                  <tr key={o.id}>
                    <td className="py-2 font-medium text-slate-900">{o.order_number}</td>
                    <td className="py-2 text-slate-600">{fmtDate(o.created_at)}</td>
                    <td className="py-2">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="py-2 text-right text-slate-900">{fmt(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
