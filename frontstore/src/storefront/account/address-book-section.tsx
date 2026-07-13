import { useState } from "react";
import type { Profile } from "@/lib/profile";
import { saveAddresses } from "@/lib/profile";
import {
  addAddress, updateAddress, removeAddress, setDefault,
  MAX_ADDRESSES, type Address, type AddressDraft,
} from "@/storefront/address-book";
import { AddressForm } from "./address-form";

export function AddressBookSection({
  profile,
  onChange,
}: {
  profile: Profile;
  onChange: (p: Profile) => void;
}) {
  const list = profile.addresses;
  const [adding, setAdding] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function persist(next: Address[]) {
    setBusy(true); setErr(null);
    try {
      await saveAddresses(profile.id, next);
      onChange({ ...profile, addresses: next });
      setAdding(false); setEditId(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setBusy(false);
    }
  }

  function onAdd(d: AddressDraft) {
    try { void persist(addAddress(list, d)); }
    catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
  }
  function onEdit(id: string, d: AddressDraft) { void persist(updateAddress(list, id, d)); }
  function onDelete(id: string) { void persist(removeAddress(list, id)); }
  function onMakeDefault(id: string) { void persist(setDefault(list, id)); }

  return (
    <section className="rounded-3xl border border-border/60 bg-card p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground">
          Saved addresses ({list.length}/{MAX_ADDRESSES})
        </h2>
        {!adding && list.length < MAX_ADDRESSES && (
          <button type="button" onClick={() => { setAdding(true); setEditId(null); }}
            className="rounded-full bg-primary px-4 py-2 text-xs font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90">
            Add address
          </button>
        )}
      </div>

      {err && <p className="mt-3 text-sm text-destructive">{err}</p>}

      {adding && (
        <div className="mt-5 rounded-2xl border border-border/60 p-4">
          <AddressForm onSave={onAdd} onCancel={() => setAdding(false)} submitting={busy} />
        </div>
      )}

      <ul className="mt-5 space-y-4">
        {list.length === 0 && !adding && (
          <li className="text-sm text-muted-foreground">No saved addresses yet.</li>
        )}
        {list.map((a) =>
          editId === a.id ? (
            <li key={a.id} className="rounded-2xl border border-border/60 p-4">
              <AddressForm
                initial={{ ...a }}
                onSave={(d) => onEdit(a.id, d)}
                onCancel={() => setEditId(null)}
                submitting={busy}
              />
            </li>
          ) : (
            <li key={a.id} className="rounded-2xl border border-border/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="text-sm">
                  <p className="font-bold">
                    {a.label}
                    {a.is_default && (
                      <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">Default</span>
                    )}
                  </p>
                  <p className="mt-1 font-medium">{a.name}</p>
                  <p>{a.address1}{a.address2 ? `, ${a.address2}` : ""}</p>
                  <p>{[a.city, a.state, a.zip].filter(Boolean).join(", ")}</p>
                  <p>{a.country}</p>
                  {a.phone && <p className="text-muted-foreground">{a.phone}</p>}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2 text-xs font-bold uppercase tracking-wider">
                  {!a.is_default && (
                    <button type="button" disabled={busy} onClick={() => onMakeDefault(a.id)} className="hover:text-primary disabled:opacity-50">Set default</button>
                  )}
                  <button type="button" disabled={busy} onClick={() => { setEditId(a.id); setAdding(false); }} className="hover:text-primary disabled:opacity-50">Edit</button>
                  <button type="button" disabled={busy} onClick={() => onDelete(a.id)} className="text-destructive hover:opacity-80 disabled:opacity-50">Delete</button>
                </div>
              </div>
            </li>
          )
        )}
      </ul>
    </section>
  );
}
