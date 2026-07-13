import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package, Plus, ShoppingCart, Users, DollarSign, Clock, TrendingUp } from "lucide-react";
import { listProducts, listCategories, listOrders, listOrderItems } from "../lib/api";
import type { Product, Category, Order, OrderItem } from "../lib/types";

const money = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const money0 = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

const STATUS_COLOR: Record<string, string> = {
  pending_payment: "#f59e0b", paid: "#22c55e", shipped: "#10b981",
  delivered: "#0ea5e9", completed: "#22c55e", cancelled: "#ef4444", refunded: "#a855f7",
};
const prettyStatus = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/* ---------- inline SVG charts (no dependency) ---------- */
function AreaChart({ data, color = "#059669", height = 190, fmt }: { data: { label: string; value: number }[]; color?: string; height?: number; fmt: (n: number) => string }) {
  const W = 760, H = height, P = { l: 6, r: 6, t: 14, b: 22 };
  const max = Math.max(1, ...data.map((d) => d.value));
  const iw = W - P.l - P.r, ih = H - P.t - P.b;
  const x = (i: number) => P.l + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v: number) => P.t + ih - (v / max) * ih;
  const line = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(" ");
  const area = `${line} L${x(data.length - 1).toFixed(1)},${(P.t + ih).toFixed(1)} L${x(0).toFixed(1)},${(P.t + ih).toFixed(1)} Z`;
  const step = Math.max(1, Math.ceil(data.length / 6));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height }} preserveAspectRatio="none">
      <defs><linearGradient id="ac" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity="0.28" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      {[0, 0.5, 1].map((g) => <line key={g} x1={P.l} x2={W - P.r} y1={P.t + ih * g} y2={P.t + ih * g} stroke="#eef2f7" strokeWidth="1" />)}
      <path d={area} fill="url(#ac)" />
      <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {data.map((d, i) => <circle key={i} cx={x(i)} cy={y(d.value)} r={d.value > 0 ? 2.6 : 0} fill={color} />)}
      {data.map((d, i) => (i % step === 0 || i === data.length - 1) ? <text key={`t${i}`} x={x(i)} y={H - 6} textAnchor="middle" fontSize="9.5" fill="#94a3b8">{d.label}</text> : null)}
      <text x={P.l} y={P.t - 3} fontSize="9.5" fill="#cbd5e1">{fmt(max)}</text>
    </svg>
  );
}

function BarChart({ data, color = "#34d399", height = 170 }: { data: { label: string; value: number }[]; color?: string; height?: number }) {
  const W = 760, H = height, P = { l: 6, r: 6, t: 10, b: 22 };
  const max = Math.max(1, ...data.map((d) => d.value));
  const iw = W - P.l - P.r, ih = H - P.t - P.b, bw = iw / data.length;
  const step = Math.max(1, Math.ceil(data.length / 6));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height }}>
      {data.map((d, i) => {
        const h = (d.value / max) * ih, xx = P.l + i * bw;
        return <g key={i}>
          <rect x={xx + bw * 0.2} y={P.t + ih - h} width={bw * 0.6} height={Math.max(h, d.value > 0 ? 2 : 0)} rx="2" fill={color} />
          {(i % step === 0 || i === data.length - 1) ? <text x={xx + bw / 2} y={H - 6} textAnchor="middle" fontSize="9.5" fill="#94a3b8">{d.label}</text> : null}
        </g>;
      })}
    </svg>
  );
}

function Donut({ segments, size = 170 }: { segments: { label: string; value: number; color: string }[]; size?: number }) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 0;
  const r = size / 2 - 13, cx = size / 2, cy = size / 2, C = 2 * Math.PI * r;
  let off = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#eef2f7" strokeWidth="13" />
        {total > 0 && segments.map((s, i) => {
          const len = (s.value / total) * C;
          const el = <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={s.color} strokeWidth="13" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform={`rotate(-90 ${cx} ${cy})`} />;
          off += len; return el;
        })}
        <text x={cx} y={cy - 1} textAnchor="middle" fontSize="24" fontWeight="700" fill="#0f172a">{total}</text>
        <text x={cx} y={cy + 16} textAnchor="middle" fontSize="10" fill="#94a3b8">orders</text>
      </svg>
      <ul className="space-y-2 text-sm">
        {segments.length === 0 ? <li className="text-slate-400">No orders yet.</li> : segments.map((s) => (
          <li key={s.label} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
            <span className="text-slate-600">{s.label}</span>
            <span className="ml-auto pl-6 font-medium text-slate-900">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function HBar({ data, color = "#059669", fmt }: { data: { label: string; value: number }[]; color?: string; fmt?: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.label}>
          <div className="mb-1 flex justify-between text-xs"><span className="text-slate-600">{d.label}</span><span className="font-semibold text-slate-900">{fmt ? fmt(d.value) : d.value}</span></div>
          <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full" style={{ width: `${Math.max((d.value / max) * 100, 3)}%`, background: color }} /></div>
        </div>
      ))}
    </div>
  );
}

const card = "rounded-xl border border-slate-200 bg-white p-5";

export function Dashboard() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([listProducts(), listCategories(), listOrders(), listOrderItems()])
      .then(([prods, cats, ords, items]) => { setProducts(prods); setCategories(cats); setOrders(ords); setOrderItems(items); })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-slate-500">Loading…</div>;
  if (error) return <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>;

  const paidOrders = orders.filter((o) => o.status === "paid" || o.status === "shipped" || o.status === "completed" || o.status === "delivered");
  const revenue = paidOrders.reduce((s, o) => s + Number(o.total), 0);
  const customers = new Set(orders.map((o) => o.customer_email.toLowerCase())).size;
  const pending = orders.filter((o) => o.status === "pending_payment").length;
  const aov = paidOrders.length ? revenue / paidOrders.length : 0;

  const kpis = [
    { label: "Revenue", value: money0(revenue), Icon: DollarSign, tint: "text-emerald-600 bg-emerald-50" },
    { label: "Orders", value: String(orders.length), Icon: ShoppingCart, tint: "text-emerald-600 bg-emerald-50" },
    { label: "Customers", value: String(customers), Icon: Users, tint: "text-violet-600 bg-violet-50" },
    { label: "Avg order", value: money0(aov), Icon: TrendingUp, tint: "text-sky-600 bg-sky-50" },
    { label: "Awaiting payment", value: String(pending), Icon: Clock, tint: "text-amber-600 bg-amber-50" },
    { label: "Products", value: String(products.length), Icon: Package, tint: "text-slate-600 bg-slate-100" },
  ];

  // day buckets (last 14 days)
  const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const today = new Date();
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today); d.setDate(today.getDate() - (13 - i));
    return { key: dayKey(d), label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }), rev: 0, cnt: 0 };
  });
  const idx = new Map(days.map((d, i) => [d.key, i]));
  paidOrders.forEach((o) => { const i = idx.get(dayKey(new Date(o.created_at))); if (i !== undefined) days[i].rev += Number(o.total); });
  orders.forEach((o) => { const i = idx.get(dayKey(new Date(o.created_at))); if (i !== undefined) days[i].cnt += 1; });

  const revenueSeries = days.map((d) => ({ label: d.label, value: d.rev }));
  const ordersSeries = days.map((d) => ({ label: d.label, value: d.cnt }));

  // status breakdown
  const statusCounts = new Map<string, number>();
  orders.forEach((o) => statusCounts.set(o.status, (statusCounts.get(o.status) ?? 0) + 1));
  const statusSegments = [...statusCounts.entries()].sort((a, b) => b[1] - a[1]).map(([s, v]) => ({ label: prettyStatus(s), value: v, color: STATUS_COLOR[s] ?? "#94a3b8" }));

  // top products by revenue
  const agg = new Map<string, number>();
  orderItems.forEach((it) => agg.set(it.product_name, (agg.get(it.product_name) ?? 0) + Number(it.line_total)));
  const topProducts = [...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([label, value]) => ({ label, value }));

  // revenue by category
  const catRevenue = categories.map((c) => {
    const names = new Set(products.filter((p) => p.category_id === c.id).map((p) => p.name));
    const rev = orderItems.filter((it) => names.has(it.product_name)).reduce((s, it) => s + Number(it.line_total), 0);
    return { label: c.name, value: rev };
  }).filter((c) => c.value > 0).sort((a, b) => b.value - a.value);

  const lowStock = products.filter((p) => p.out_of_stock);

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Dashboard</h1>

      {/* KPI cards */}
      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map(({ label, value, Icon, tint }) => (
          <div key={label} className={card}>
            <span className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg ${tint}`}><Icon size={18} /></span>
            <div className="text-2xl font-bold text-slate-900">{value}</div>
            <div className="mt-0.5 text-xs text-slate-500">{label}</div>
          </div>
        ))}
      </div>

      {/* Revenue area chart */}
      <div className={`mb-6 ${card}`}>
        <div className="mb-1 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Revenue</h2>
          <span className="text-xs text-slate-400">Last 14 days · {money(days.reduce((s, d) => s + d.rev, 0))}</span>
        </div>
        <AreaChart data={revenueSeries} fmt={money0} />
      </div>

      {/* Orders bar + status donut */}
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <div className={card}>
          <h2 className="mb-3 font-semibold text-slate-900">Orders per day</h2>
          <BarChart data={ordersSeries} />
        </div>
        <div className={card}>
          <h2 className="mb-4 font-semibold text-slate-900">Order status</h2>
          <Donut segments={statusSegments} />
        </div>
      </div>

      {/* Top products + category revenue */}
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <div className={card}>
          <h2 className="mb-4 font-semibold text-slate-900">Top products <span className="text-xs font-normal text-slate-400">by revenue</span></h2>
          {topProducts.length ? <HBar data={topProducts} fmt={money} /> : <p className="text-sm text-slate-500">No sales yet.</p>}
        </div>
        <div className={card}>
          <h2 className="mb-4 font-semibold text-slate-900">Revenue by category</h2>
          {catRevenue.length ? <HBar data={catRevenue} color="#0ea5e9" fmt={money} /> : <p className="text-sm text-slate-500">No sales yet.</p>}
        </div>
      </div>

      {/* Low stock + actions */}
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <div className={card}>
          <h2 className="mb-3 font-semibold text-slate-900">Out of stock</h2>
          {lowStock.length === 0 ? <p className="text-sm text-slate-500">All products in stock.</p> : (
            <ul className="divide-y divide-slate-100">
              {lowStock.slice(0, 8).map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="text-slate-700">{p.name}</span>
                  <Link to={`/products/${p.id}`} className="font-medium text-emerald-600 hover:text-emerald-700">Edit</Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={`${card} flex flex-col justify-center gap-3`}>
          <h2 className="font-semibold text-slate-900">Quick actions</h2>
          <div className="flex flex-wrap gap-3">
            <Link to="/products/new" className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"><Plus size={16} /> Add product</Link>
            <Link to="/products" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><Package size={16} /> Manage products</Link>
            <Link to="/orders" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><ShoppingCart size={16} /> View orders</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
