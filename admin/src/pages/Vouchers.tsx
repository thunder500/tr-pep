import { useEffect, useState } from "react";
import { Plus, Trash2, Pencil, Copy, Check } from "lucide-react";
import {
  listVouchers,
  createVoucher,
  updateVoucher,
  deleteVoucher,
  voucherUsage,
} from "../lib/api";
import type { Voucher } from "../lib/types";

// The public store URL. Landing pages and shared links use ?voucher=CODE to
// auto-apply the discount at checkout.
const STORE_URL = "https://www.trusted-pep.com";

const toLocalInput = (iso: string | null) =>
  iso ? new Date(iso).toISOString().slice(0, 16) : "";
const toIso = (local: string) => (local ? new Date(local).toISOString() : null);

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";

export function Vouchers() {
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [usage, setUsage] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [percent, setPercent] = useState("20");
  const [active, setActive] = useState(true);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [vs, u] = await Promise.all([listVouchers(), voucherUsage()]);
      setVouchers(vs);
      setUsage(u);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setCode("");
    setPercent("20");
    setActive(true);
    setStartsAt("");
    setEndsAt("");
  };

  const startEdit = (v: Voucher) => {
    setEditingId(v.id);
    setCode(v.code);
    setPercent(String(v.percent));
    setActive(v.active);
    setStartsAt(toLocalInput(v.starts_at));
    setEndsAt(toLocalInput(v.ends_at));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async () => {
    setError(null);
    const pct = Number(percent);
    const norm = code.trim().toUpperCase();
    if (!norm) {
      setError("Enter a voucher code.");
      return;
    }
    if (!Number.isFinite(pct) || pct < 1 || pct > 95) {
      setError("Discount percent must be between 1 and 95.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        code: norm,
        percent: pct,
        active,
        starts_at: toIso(startsAt),
        ends_at: toIso(endsAt),
      };
      if (editingId) await updateVoucher(editingId, payload);
      else await createVoucher(payload);
      resetForm();
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (v: Voucher) => {
    setError(null);
    try {
      await updateVoucher(v.id, { active: !v.active });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const remove = async (v: Voucher) => {
    if (!confirm(`Delete voucher ${v.code}? This cannot be undone.`)) return;
    setError(null);
    try {
      await deleteVoucher(v.id);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const copyLink = async (v: Voucher) => {
    const link = `${STORE_URL}/?voucher=${encodeURIComponent(v.code)}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(v.id);
      setTimeout(() => setCopied((c) => (c === v.id ? null : c)), 1500);
    } catch {
      /* clipboard blocked; ignore */
    }
  };

  const input = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white";

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Vouchers</h1>
        <p className="mt-1 text-sm text-slate-500">
          Discount codes that apply automatically at checkout. Share a code with{" "}
          <code className="rounded bg-slate-100 px-1">?voucher=CODE</code> on any link, for
          example from the landing page, and the discount comes off the whole order.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      {/* Create / edit form */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600">
          {editingId ? "Edit voucher" : "New voucher"}
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">Code</span>
            <input
              className={`${input} uppercase`}
              placeholder="WELCOME20"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">Discount %</span>
            <input
              className={input}
              type="number"
              min={1}
              max={95}
              value={percent}
              onChange={(e) => setPercent(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">
              Starts (optional)
            </span>
            <input
              className={input}
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">
              Ends — auto-off (optional)
            </span>
            <input
              className={input}
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="rounded"
            />
            Active
          </label>
          <div className="ml-auto flex gap-2">
            {editingId && (
              <button
                onClick={resetForm}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
            <button
              onClick={save}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Plus size={16} />
              {editingId ? "Save changes" : "Add voucher"}
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-slate-500">Loading…</div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-slate-700">Code</th>
                <th className="px-4 py-3 text-left font-medium text-slate-700">Discount</th>
                <th className="px-4 py-3 text-left font-medium text-slate-700">Status</th>
                <th className="px-4 py-3 text-left font-medium text-slate-700">Schedule</th>
                <th className="px-4 py-3 text-left font-medium text-slate-700">Used</th>
                <th className="px-4 py-3 text-left font-medium text-slate-700">Link</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vouchers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No vouchers yet. Create one above.
                  </td>
                </tr>
              ) : (
                vouchers.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{v.code}</td>
                    <td className="px-4 py-3 text-slate-700">{v.percent}% off</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => toggle(v)}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          v.active
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {v.active ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      <div>Start: {fmtDate(v.starts_at)}</div>
                      <div>End: {fmtDate(v.ends_at)}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{usage[v.code] ?? 0}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => copyLink(v)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
                      >
                        {copied === v.id ? <Check size={13} /> : <Copy size={13} />}
                        {copied === v.id ? "Copied" : "Copy link"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => startEdit(v)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                          title="Edit"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => remove(v)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
