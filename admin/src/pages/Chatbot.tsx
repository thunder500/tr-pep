import { useEffect, useState } from "react";
import { getChatSettings, updateChatSettings } from "../lib/api";
import type { ChatSettings } from "../lib/types";

type FormState = {
  enabled: boolean;
  provider: string;
  model: string;
  persona: string;
  apiKey: string; // write-only; blank means "keep current key"
};

const PROVIDERS: [string, string][] = [
  ["google", "Google (Gemini)"],
  ["openai", "OpenAI"],
  ["openrouter", "OpenRouter — any model"],
  ["groq", "Groq"],
  ["mistral", "Mistral"],
  ["deepseek", "DeepSeek"],
  ["xai", "xAI (Grok)"],
  ["together", "Together AI"],
];

// Models shown automatically per provider (editable — you can type any model id).
const MODELS: Record<string, string[]> = {
  google: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash", "gemini-2.0-flash-lite", "gemini-1.5-flash", "gemini-1.5-pro"],
  openai: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1", "o4-mini"],
  openrouter: ["openai/gpt-4o-mini", "anthropic/claude-3.5-sonnet", "google/gemini-2.0-flash-001", "meta-llama/llama-3.3-70b-instruct", "deepseek/deepseek-chat"],
  groq: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "gemma2-9b-it", "mixtral-8x7b-32768"],
  mistral: ["mistral-small-latest", "mistral-large-latest", "open-mistral-nemo"],
  deepseek: ["deepseek-chat", "deepseek-reasoner"],
  xai: ["grok-2-latest", "grok-2-mini", "grok-beta"],
  together: ["meta-llama/Llama-3.3-70B-Instruct-Turbo", "mistralai/Mixtral-8x7B-Instruct-v0.1"],
};

const KEY_HINT: Record<string, string> = {
  google: "aistudio.google.com/apikey",
  openai: "platform.openai.com/api-keys",
  openrouter: "openrouter.ai/keys",
  groq: "console.groq.com/keys",
  mistral: "console.mistral.ai/api-keys",
  deepseek: "platform.deepseek.com",
  xai: "console.x.ai",
  together: "api.together.ai/settings/api-keys",
};

const toForm = (s: ChatSettings): FormState => ({
  enabled: s.enabled, provider: s.provider, model: s.model, persona: s.persona, apiKey: "",
});

export function Chatbot() {
  const [form, setForm] = useState<FormState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = async () => {
    setLoading(true); setError(null);
    try { setForm(toForm(await getChatSettings())); }
    catch (e: unknown) { setError((e as Error).message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setSaved(false);
  };
  const setProvider = (p: string) => {
    setForm((prev) => (prev ? { ...prev, provider: p, model: MODELS[p]?.[0] ?? prev.model } : prev));
    setSaved(false);
  };

  const handleSave = async () => {
    if (!form) return;
    setSaving(true); setError(null); setSaved(false);
    try {
      const patch: Partial<ChatSettings> = {
        enabled: form.enabled, provider: form.provider, model: form.model.trim(), persona: form.persona,
      };
      if (form.apiKey.trim()) patch.api_key = form.apiKey.trim(); // only write when a new key is entered
      await updateChatSettings(patch);
      setForm((prev) => (prev ? { ...prev, apiKey: "" } : prev));
      setSaved(true);
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setSaving(false); }
  };

  const inp = "rounded-lg border border-slate-300 px-3 py-2 text-sm";
  const card = "rounded-xl border border-slate-200 bg-white p-5";
  const label = "mb-1 block text-sm font-medium text-slate-700";

  return (
    <div className="max-w-2xl">
      <h1 className="mb-2 text-2xl font-bold text-slate-900">Chatbot</h1>
      <p className="mb-6 text-sm text-slate-500">
        Configure the AI chat assistant that appears on the storefront. Changes take effect immediately for new conversations.
      </p>

      {error && <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {loading || !form ? (
        <div className="text-slate-500">Loading...</div>
      ) : (
        <div className="flex flex-col gap-6">
          <section className={card}>
            <h2 className="text-base font-semibold text-slate-900">Availability</h2>
            <p className="mb-4 mt-1 text-sm text-slate-500">Toggle the chat widget on or off for all storefront visitors.</p>
            <label className="flex cursor-pointer items-center gap-3">
              <input type="checkbox" checked={form.enabled} onChange={(e) => set("enabled", e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-emerald-600" />
              <span className="text-sm font-medium text-slate-700">{form.enabled ? "Chatbot enabled" : "Chatbot disabled"}</span>
            </label>
          </section>

          <section className={card}>
            <h2 className="text-base font-semibold text-slate-900">Provider &amp; model</h2>
            <p className="mb-4 mt-1 text-sm text-slate-500">
              Pick any AI provider. Models for that provider appear automatically — or type any model id.
            </p>
            <div className="flex flex-col gap-4 sm:flex-row">
              <div className="flex-1">
                <label className={label}>Provider</label>
                <select className={`${inp} w-full`} value={form.provider} onChange={(e) => setProvider(e.target.value)}>
                  {PROVIDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="flex-1">
                <label className={label}>Model</label>
                <input list="if-models" className={`${inp} w-full`} placeholder={MODELS[form.provider]?.[0] ?? "model id"} value={form.model} onChange={(e) => set("model", e.target.value)} />
                <datalist id="if-models">
                  {(MODELS[form.provider] ?? []).map((m) => <option key={m} value={m} />)}
                </datalist>
              </div>
            </div>
          </section>

          <section className={card}>
            <h2 className="text-base font-semibold text-slate-900">API key</h2>
            <p className="mb-4 mt-1 text-sm text-slate-500">
              Paste the API key for the selected provider. Stored securely on the server and never shown again.
              {KEY_HINT[form.provider] ? <> Get one at <span className="font-medium text-slate-600">{KEY_HINT[form.provider]}</span>.</> : null}
              {" "}Tip: an <span className="font-medium">OpenRouter</span> key works with virtually any model (Claude, Gemini, GPT, Llama…).
            </p>
            <input type="password" autoComplete="off" className={`${inp} w-full`} placeholder="Paste API key — leave blank to keep the current one" value={form.apiKey} onChange={(e) => set("apiKey", e.target.value)} />
          </section>

          <section className={card}>
            <h2 className="text-base font-semibold text-slate-900">Assistant prompt</h2>
            <p className="mb-4 mt-1 text-sm text-slate-500">
              Instructions that shape how the assistant talks and what it knows. The built-in safety rules
              (research-use-only, no medical/dosing advice) are always enforced on top of this.
            </p>
            <textarea className={`${inp} w-full font-mono text-xs`} rows={10} placeholder="Describe the assistant's role, tone, what to help with, and anything specific to your store." value={form.persona} onChange={(e) => set("persona", e.target.value)} />
          </section>

          <div className="flex items-center gap-3">
            <button onClick={handleSave} disabled={saving} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60">
              {saving ? "Saving..." : "Save settings"}
            </button>
            {saved && <span className="text-sm font-medium text-emerald-700">Settings saved.</span>}
          </div>
        </div>
      )}
    </div>
  );
}
