import { useEffect, useState } from "react";
import { getSettings, updateSettings } from "../lib/api";
import type { StoreSettings } from "../lib/types";

type FormState = {
  shipping_fee: string;
  free_shipping_threshold: string;
};

const toForm = (s: StoreSettings): FormState => ({
  shipping_fee: String(s.shipping_fee ?? 0),
  free_shipping_threshold: String(s.free_shipping_threshold ?? 0),
});

export function Settings() {
  const [form, setForm] = useState<FormState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getSettings();
      setForm(toForm(data));
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const set = (key: keyof FormState, value: string) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setSaved(false);
  };

  const handleSave = async () => {
    if (!form) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await updateSettings({
        shipping_fee: Number(form.shipping_fee) || 0,
        free_shipping_threshold: Number(form.free_shipping_threshold) || 0,
      });
      setSaved(true);
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const inp = "rounded-lg border border-slate-300 px-3 py-2 text-sm";
  const card = "rounded-xl border border-slate-200 bg-white p-5";
  const label = "mb-1 block text-sm font-medium text-slate-700";

  return (
    <div className="max-w-2xl">
      <h1 className="mb-2 text-2xl font-bold text-slate-900">Settings</h1>
      <p className="mb-6 text-sm text-slate-500">
        Shipping rules used for storefront order totals. Payments are handled by NexaPay at
        checkout. Changes take effect immediately.
      </p>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      {loading || !form ? (
        <div className="text-slate-500">Loading...</div>
      ) : (
        <div className="flex flex-col gap-6">
          <section className={card}>
            <h2 className="text-base font-semibold text-slate-900">Shipping</h2>
            <p className="mb-4 mt-1 text-sm text-slate-500">
              The flat shipping fee applies to every order below the free shipping threshold. Orders
              at or above the threshold ship free.
            </p>
            <div className="flex flex-col gap-4 sm:flex-row">
              <div className="flex-1">
                <label className={label}>Shipping fee (USD)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className={`${inp} w-full`}
                  value={form.shipping_fee}
                  onChange={(e) => set("shipping_fee", e.target.value)}
                />
              </div>
              <div className="flex-1">
                <label className={label}>Free shipping threshold (USD)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className={`${inp} w-full`}
                  value={form.free_shipping_threshold}
                  onChange={(e) => set("free_shipping_threshold", e.target.value)}
                />
              </div>
            </div>
          </section>

          <div className="flex items-center gap-3">
            <button
              onClick={handleSave}
              disabled={saving}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save settings"}
            </button>
            {saved && <span className="text-sm font-medium text-emerald-700">Settings saved.</span>}
          </div>
        </div>
      )}
    </div>
  );
}
