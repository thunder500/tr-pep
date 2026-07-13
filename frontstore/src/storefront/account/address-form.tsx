import { useState, type FormEvent } from "react";
import type { AddressDraft } from "@/storefront/address-book";

const EMPTY: AddressDraft = {
  label: "Home", name: "", address1: "", address2: "", city: "",
  state: "", zip: "", country: "USA", phone: "",
};

const LABELS = ["Home", "Work", "Lab", "Other"];

const inp =
  "w-full rounded-2xl border border-border bg-background/70 px-5 py-3 text-sm focus:border-primary focus:outline-none";

export function AddressForm({
  initial,
  onSave,
  onCancel,
  submitting,
}: {
  initial?: AddressDraft;
  onSave: (d: AddressDraft) => void;
  onCancel?: () => void;
  submitting?: boolean;
}) {
  const [form, setForm] = useState<AddressDraft>({ ...EMPTY, ...initial });
  const set = (k: keyof AddressDraft) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    onSave(form);
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Label</span>
        <select value={form.label} onChange={set("label")} className={inp}>
          {LABELS.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Full name</span>
        <input required value={form.name} onChange={set("name")} className={inp} />
      </label>
      <label className="sm:col-span-2 block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Address line 1</span>
        <input required value={form.address1} onChange={set("address1")} className={inp} />
      </label>
      <label className="sm:col-span-2 block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Address line 2 (optional)</span>
        <input value={form.address2 ?? ""} onChange={set("address2")} className={inp} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">City</span>
        <input required value={form.city} onChange={set("city")} className={inp} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">State</span>
        <input required value={form.state} onChange={set("state")} className={inp} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">ZIP</span>
        <input required value={form.zip} onChange={set("zip")} className={inp} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Country</span>
        <input required value={form.country} onChange={set("country")} className={inp} />
      </label>
      <label className="sm:col-span-2 block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Phone (optional)</span>
        <input type="tel" value={form.phone ?? ""} onChange={set("phone")} className={inp} />
      </label>
      <div className="sm:col-span-2 flex gap-2">
        <button type="submit" disabled={submitting}
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90 disabled:opacity-50">
          {submitting ? "Saving..." : "Save address"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel}
            className="rounded-full border border-border px-5 py-2.5 text-sm font-bold uppercase tracking-wider hover:border-primary">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
