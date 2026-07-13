import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FileText, Plus, Trash2, Upload } from "lucide-react";
import {
  createProduct, getProduct, listCategories, updateProduct, uploadImage, uploadCoa, slugify,
} from "../lib/api";
import { resolveImage } from "../lib/resolve-image";
import type { Category, ProductInput, Spec, Variant } from "../lib/types";

const inp = "rounded-lg border border-slate-300 px-3 py-2 text-sm";

function RepeatableRow({ onRemove, children }: { onRemove: () => void; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <div className="flex flex-1 gap-2">{children}</div>
      <button type="button" onClick={onRemove} className="mt-2 text-slate-400 hover:text-red-500">
        <Trash2 size={15} />
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-slate-600">{label}</label>
      {children}
    </div>
  );
}

export function ProductEditor() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const isEdit = Boolean(id);

  const [cats, setCats] = useState<Category[]>([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugManual, setSlugManual] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [tagline, setTagline] = useState("");
  const [badge, setBadge] = useState("");
  const [outOfStock, setOutOfStock] = useState(false);
  const [sale, setSale] = useState(false);
  const [promo, setPromo] = useState(false);
  const [promoPercent, setPromoPercent] = useState(0);
  const [promoStartsAt, setPromoStartsAt] = useState("");
  const [promoEndsAt, setPromoEndsAt] = useState("");
  const [status, setStatus] = useState<"published" | "draft">("published");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [coaUrl, setCoaUrl] = useState<string | null>(null);
  const [coaUploading, setCoaUploading] = useState(false);
  const [variants, setVariants] = useState<Variant[]>([{ label: "", price: 0 }]);
  const [description, setDescription] = useState<string[]>([""]);
  const [specs, setSpecs] = useState<Spec[]>([{ label: "", value: "" }]);
  const [sortOrder, setSortOrder] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const coaFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const init = async () => {
      const [catList] = await Promise.all([
        listCategories(),
        isEdit && id
          ? getProduct(id).then((p) => {
              setName(p.name); setSlug(p.slug); setCategoryId(p.category_id);
              setTagline(p.tagline); setBadge(p.badge ?? "");
              setOutOfStock(p.out_of_stock); setSale(p.sale); setPromo(p.promo ?? false); setStatus(p.status ?? "published"); setImageUrl(p.image_url); setCoaUrl(p.coa_url ?? null);
              setVariants(p.variants.length ? p.variants : [{ label: "", price: 0 }]);
              setDescription(p.description.length ? p.description : [""]);
              setSpecs(p.specs.length ? p.specs : [{ label: "", value: "" }]);
              setSortOrder(p.sort_order);
              setPromoPercent(p.promo_percent ?? 0);
              setPromoStartsAt(p.promo_starts_at ? p.promo_starts_at.slice(0, 16) : "");
              setPromoEndsAt(p.promo_ends_at ? p.promo_ends_at.slice(0, 16) : "");
            })
          : Promise.resolve(),
      ]);
      setCats(catList);
      setLoading(false);
    };
    init().catch((e: Error) => { setError(e.message); setLoading(false); });
  }, [id, isEdit]);

  const handleNameChange = (v: string) => {
    setName(v);
    if (!slugManual) setSlug(slugify(v));
  };

  const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try { setImageUrl(await uploadImage(file)); }
    catch (err: unknown) { setError((err as Error).message); }
    finally { setUploading(false); }
  };

  const handleCoaUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "application/pdf") { setError("COA must be a PDF file."); return; }
    if (file.size > 10 * 1024 * 1024) { setError("COA PDF must be 10 MB or smaller."); return; }
    setCoaUploading(true);
    try { setCoaUrl(await uploadCoa(file)); setError(null); }
    catch (err: unknown) { setError((err as Error).message); }
    finally { setCoaUploading(false); }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true); setError(null);
    const input: ProductInput = {
      slug, name, category_id: categoryId, tagline, badge: badge || null,
      out_of_stock: outOfStock, sale, promo,
      promo_percent: promo ? Number(promoPercent) || 0 : 0,
      promo_starts_at: promo && promoStartsAt ? new Date(promoStartsAt).toISOString() : null,
      promo_ends_at: promo && promoEndsAt ? new Date(promoEndsAt).toISOString() : null,
      status, image_url: imageUrl, coa_url: coaUrl, sort_order: sortOrder,
      variants: variants.filter((v) => v.label).map((v) => ({ ...v, price: Number(v.price) })),
      description: description.filter(Boolean),
      specs: specs.filter((s) => s.label || s.value),
    };
    try {
      if (isEdit && id) await updateProduct(id, input);
      else await createProduct(input);
      nav("/products");
    } catch (err: unknown) { setError((err as Error).message); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="text-slate-500">Loading…</div>;

  const card = "rounded-xl border border-slate-200 bg-white p-5";

  return (
    <form onSubmit={handleSubmit} className="w-full">
      {/* header with actions */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">
          {isEdit ? "Edit product" : "New product"}
        </h1>
        <div className="flex items-center gap-3">
          <Link to="/products" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
            Cancel
          </Link>
          <button type="submit" disabled={saving}
            className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60">
            {saving ? "Saving…" : "Save product"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-3">
        {/* MAIN column */}
        <div className="space-y-6 lg:col-span-2">
          <div className={card}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name *">
                <input required className={inp} value={name} onChange={(e) => handleNameChange(e.target.value)} />
              </Field>
              <Field label="Slug *">
                <input required className={inp} value={slug}
                  onChange={(e) => { setSlug(e.target.value); setSlugManual(true); }} />
              </Field>
            </div>
            <div className="mt-4">
              <Field label="Tagline">
                <input className={inp} value={tagline} onChange={(e) => setTagline(e.target.value)} />
              </Field>
            </div>
          </div>

          <fieldset className={card}>
            <legend className="px-1 text-sm font-semibold text-slate-700">Variants &amp; pricing</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {variants.map((v, i) => (
                <RepeatableRow key={i} onRemove={() => setVariants(variants.filter((_, j) => j !== i))}>
                  <input className={`${inp} flex-1`} placeholder="Label (e.g. 10 mg)" value={v.label}
                    onChange={(e) => setVariants(variants.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} />
                  <input type="number" step="0.01" className={`${inp} w-28`} placeholder="Price" value={v.price}
                    onChange={(e) => setVariants(variants.map((x, j) => j === i ? { ...x, price: Number(e.target.value) } : x))} />
                </RepeatableRow>
              ))}
            </div>
            <button type="button" onClick={() => setVariants([...variants, { label: "", price: 0 }])}
              className="mt-3 inline-flex items-center gap-1 text-sm text-emerald-700 hover:text-emerald-900">
              <Plus size={14} />Add variant
            </button>
          </fieldset>

          <fieldset className={card}>
            <legend className="px-1 text-sm font-semibold text-slate-700">Description</legend>
            <div className="mt-2 space-y-2">
              {description.map((d, i) => (
                <RepeatableRow key={i} onRemove={() => setDescription(description.filter((_, j) => j !== i))}>
                  <textarea className={`${inp} flex-1`} rows={2} value={d}
                    onChange={(e) => setDescription(description.map((x, j) => j === i ? e.target.value : x))} />
                </RepeatableRow>
              ))}
            </div>
            <button type="button" onClick={() => setDescription([...description, ""])}
              className="mt-3 inline-flex items-center gap-1 text-sm text-emerald-700 hover:text-emerald-900">
              <Plus size={14} />Add paragraph
            </button>
          </fieldset>

          <fieldset className={card}>
            <legend className="px-1 text-sm font-semibold text-slate-700">Specifications</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {specs.map((s, i) => (
                <RepeatableRow key={i} onRemove={() => setSpecs(specs.filter((_, j) => j !== i))}>
                  <input className={`${inp} flex-1`} placeholder="Label" value={s.label}
                    onChange={(e) => setSpecs(specs.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} />
                  <input className={`${inp} flex-1`} placeholder="Value" value={s.value}
                    onChange={(e) => setSpecs(specs.map((x, j) => j === i ? { ...x, value: e.target.value } : x))} />
                </RepeatableRow>
              ))}
            </div>
            <button type="button" onClick={() => setSpecs([...specs, { label: "", value: "" }])}
              className="mt-3 inline-flex items-center gap-1 text-sm text-emerald-700 hover:text-emerald-900">
              <Plus size={14} />Add spec
            </button>
          </fieldset>
        </div>

        {/* SIDE column */}
        <aside className="space-y-6 lg:sticky lg:top-8">
          <div className={card}>
            <div className="space-y-4">
              <Field label="Category *">
                <select required className={inp} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  <option value="">Select…</option>
                  {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Badge">
                <select className={inp} value={badge} onChange={(e) => setBadge(e.target.value)}>
                  <option value="">None</option>
                  <option value="Popular">Popular</option>
                  <option value="New">New</option>
                  <option value="Sale">Sale</option>
                  <option value="Best Seller">Best Seller</option>
                  <option value="Limited">Limited</option>
                  {badge && !["Popular", "New", "Sale", "Best Seller", "Limited"].includes(badge) && (
                    <option value={badge}>{badge}</option>
                  )}
                </select>
              </Field>
              <Field label="Visibility">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={status === "draft"}
                    onChange={(e) => setStatus(e.target.checked ? "draft" : "published")} />
                  Draft — hidden from store (not purchasable)
                </label>
              </Field>
              <div className="flex gap-6 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={outOfStock} onChange={(e) => setOutOfStock(e.target.checked)} />
                  Out of stock
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={sale} onChange={(e) => setSale(e.target.checked)} />
                  On sale
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={promo} onChange={(e) => setPromo(e.target.checked)} />
                  Promo — pin to top of shop
                </label>
              </div>
              {promo && (
                <div className="mt-3 grid gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 sm:grid-cols-3">
                  <label className="text-sm text-slate-700">
                    <span className="mb-1 block font-medium">Discount %</span>
                    <input type="number" min={0} max={95} className={`${inp} w-full`}
                      value={promoPercent} onChange={(e) => setPromoPercent(Number(e.target.value))} />
                  </label>
                  <label className="text-sm text-slate-700">
                    <span className="mb-1 block font-medium">Starts (optional)</span>
                    <input type="datetime-local" className={`${inp} w-full`}
                      value={promoStartsAt} onChange={(e) => setPromoStartsAt(e.target.value)} />
                  </label>
                  <label className="text-sm text-slate-700">
                    <span className="mb-1 block font-medium">Ends — auto-removes</span>
                    <input type="datetime-local" className={`${inp} w-full`}
                      value={promoEndsAt} onChange={(e) => setPromoEndsAt(e.target.value)} />
                  </label>
                </div>
              )}
            </div>
          </div>

          <div className={card}>
            <div className="text-xs font-medium text-slate-600">Image</div>
            <div className="mt-3 flex flex-col items-center gap-3">
              <img
                src={resolveImage({ name, image_url: imageUrl })}
                alt="product preview"
                className="h-44 w-full rounded-lg border border-slate-200 bg-white object-contain p-3"
              />
              <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-60">
                <Upload size={14} />{uploading ? "Uploading…" : "Upload image"}
              </button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
              <span className="text-xs text-slate-400">
                {imageUrl ? "Uploaded photo" : "Default vial — upload to replace"}
              </span>
            </div>
          </div>

          <div className={card}>
            <div className="text-xs font-medium text-slate-600">Certificate of Analysis (PDF)</div>
            <div className="mt-3 flex flex-col gap-3">
              {coaUrl ? (
                <a href={coaUrl} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-sm text-emerald-700 underline">
                  <FileText size={14} /> View current COA
                </a>
              ) : (
                <span className="text-xs text-slate-400">No COA uploaded yet.</span>
              )}
              <button type="button" disabled={coaUploading} onClick={() => coaFileRef.current?.click()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-60">
                <Upload size={14} />{coaUploading ? "Uploading…" : coaUrl ? "Replace PDF" : "Upload PDF"}
              </button>
              {coaUrl && (
                <button type="button" onClick={() => setCoaUrl(null)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-red-600 hover:bg-red-50">
                  <Trash2 size={14} /> Remove COA
                </button>
              )}
              <input ref={coaFileRef} type="file" accept="application/pdf" className="hidden" onChange={handleCoaUpload} />
            </div>
          </div>
        </aside>
      </div>
    </form>
  );
}
