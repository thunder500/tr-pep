import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { listCategories, createCategory, updateCategory, deleteCategory, slugify } from "../lib/api";
import type { Category } from "../lib/types";

export function Categories() {
  const [cats, setCats] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Record<string, string>>({});
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    try {
      const data = await listCategories();
      setCats(data);
      setEditing(Object.fromEntries(data.map((c) => [c.id, c.name])));
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleAdd = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setAdding(true);
    setError(null);
    try {
      await createCategory({ name: trimmed, slug: slugify(trimmed), sort_order: cats.length });
      setNewName("");
      await load();
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setAdding(false);
    }
  };

  const handleSave = async (id: string) => {
    const name = editing[id]?.trim();
    if (!name) return;
    setRowErrors((prev) => ({ ...prev, [id]: "" }));
    try {
      await updateCategory(id, { name, slug: slugify(name) });
      await load();
    } catch (e: unknown) {
      setRowErrors((prev) => ({ ...prev, [id]: (e as Error).message }));
    }
  };

  const handleDelete = async (id: string) => {
    setRowErrors((prev) => ({ ...prev, [id]: "" }));
    try {
      await deleteCategory(id);
      await load();
    } catch (e: unknown) {
      setRowErrors((prev) => ({ ...prev, [id]: (e as Error).message }));
    }
  };

  const inp = "rounded-lg border border-slate-300 px-3 py-2 text-sm";

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Categories</h1>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      <div className="mb-6 flex gap-3">
        <input
          className={inp}
          placeholder="New category name"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAdd(); } }}
        />
        <button
          onClick={handleAdd}
          disabled={adding || !newName.trim()}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {adding ? "Adding…" : "Add"}
        </button>
      </div>

      {loading ? (
        <div className="text-slate-500">Loading…</div>
      ) : cats.length === 0 ? (
        <p className="text-sm text-slate-500">No categories yet.</p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <ul className="divide-y divide-slate-100">
            {cats.map((c) => (
              <li key={c.id} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <input
                    className={`${inp} flex-1`}
                    value={editing[c.id] ?? c.name}
                    onChange={(e) =>
                      setEditing((prev) => ({ ...prev, [c.id]: e.target.value }))
                    }
                  />
                  <button
                    onClick={() => handleSave(c.id)}
                    className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => handleDelete(c.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
                {rowErrors[c.id] && (
                  <p className="mt-1 text-xs text-red-600">{rowErrors[c.id]}</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
