import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Trash2 } from "lucide-react";
import { listProducts, listCategories, deleteProducts, setFlags, fmt } from "../lib/api";
import { resolveImage } from "../lib/resolve-image";
import type { Product, Category } from "../lib/types";

export function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [stockFilter, setStockFilter] = useState("");
  const [saleFilter, setSaleFilter] = useState("");
  const [promoFilter, setPromoFilter] = useState("");

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [prods, cats] = await Promise.all([listProducts(), listCategories()]);
      setProducts(prods);
      setCategories(cats);
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = products.filter((p) => {
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (catFilter && p.category_id !== catFilter) return false;
    if (stockFilter === "in" && p.out_of_stock) return false;
    if (stockFilter === "out" && !p.out_of_stock) return false;
    if (saleFilter === "sale" && !p.sale) return false;
    if (saleFilter === "nosale" && p.sale) return false;
    if (promoFilter === "promo" && !p.promo) return false;
    if (promoFilter === "nopromo" && p.promo) return false;
    return true;
  });

  const allChecked = filtered.length > 0 && filtered.every((p) => selected.has(p.id));

  const toggleAll = () => {
    setSelected(allChecked ? new Set() : new Set(filtered.map((p) => p.id)));
  };

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const selectedIds = [...selected];

  const bulkAction = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
      setSelected(new Set());
      await load();
    } catch (e: unknown) {
      setError((e as Error).message);
    }
  };

  const handleDelete = () => {
    if (!confirm(`Delete ${selectedIds.length} product(s)?`)) return;
    bulkAction(() => deleteProducts(selectedIds));
  };

  const selCls = "rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white";

  if (loading) return <div className="text-slate-500">Loading…</div>;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Products</h1>
        <Link
          to="/products/new"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          <Plus size={16} />
          Add product
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            className="rounded-lg border border-slate-300 py-2 pl-8 pr-3 text-sm"
            placeholder="Search products…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className={selCls} value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select className={selCls} value={stockFilter} onChange={(e) => setStockFilter(e.target.value)}>
          <option value="">Any stock</option>
          <option value="in">In stock</option>
          <option value="out">Out of stock</option>
        </select>
        <select className={selCls} value={saleFilter} onChange={(e) => setSaleFilter(e.target.value)}>
          <option value="">Any sale</option>
          <option value="sale">On sale</option>
          <option value="nosale">Not on sale</option>
        </select>
        <select className={selCls} value={promoFilter} onChange={(e) => setPromoFilter(e.target.value)}>
          <option value="">Any promo</option>
          <option value="promo">On promo</option>
          <option value="nopromo">No promo</option>
        </select>
      </div>

      {selectedIds.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2">
          <span className="mr-1 text-sm font-medium text-emerald-900">
            {selectedIds.length} selected
          </span>
          {(
            [
              ["Mark out of stock", () => setFlags(selectedIds, { out_of_stock: true })],
              ["Mark in stock", () => setFlags(selectedIds, { out_of_stock: false })],
              ["Mark sale", () => setFlags(selectedIds, { sale: true })],
              ["Unmark sale", () => setFlags(selectedIds, { sale: false })],
            ] as [string, () => Promise<void>][]
          ).map(([label, fn]) => (
            <button
              key={label}
              onClick={() => bulkAction(fn)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm text-slate-700 hover:bg-slate-50"
            >
              {label}
            </button>
          ))}
          <button
            onClick={handleDelete}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1 text-sm text-red-600 hover:bg-red-50"
          >
            <Trash2 size={14} />
            Delete
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="w-10 px-4 py-3">
                <input type="checkbox" checked={allChecked} onChange={toggleAll} className="rounded" />
              </th>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Name</th>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Category</th>
              <th className="px-4 py-3 text-left font-medium text-slate-700">From</th>
              <th className="px-4 py-3 text-left font-medium text-slate-700">Flags</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  No products found.
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const minPrice =
                  p.variants.length > 0
                    ? Math.min(...p.variants.map((v) => v.price))
                    : null;
                return (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected.has(p.id)}
                        onChange={() => toggle(p.id)}
                        className="rounded"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveImage(p)}
                          alt=""
                          className="h-10 w-10 shrink-0 rounded-md border border-slate-200 bg-white object-contain p-1"
                        />
                        <span className="font-medium text-slate-900">{p.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {p.categories?.name ?? <span className="text-slate-400">—</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {minPrice !== null ? fmt(minPrice) : <span className="text-slate-400">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {p.status === "draft" && (
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                            Draft
                          </span>
                        )}
                        {p.out_of_stock && (
                          <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                            OOS
                          </span>
                        )}
                        {p.sale && (
                          <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                            Sale
                          </span>
                        )}
                        {p.badge && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                            {p.badge}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/products/${p.id}`}
                        className="text-emerald-700 hover:text-emerald-900"
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
