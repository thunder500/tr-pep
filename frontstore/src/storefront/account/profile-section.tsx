import { useRef, useState } from "react";
import type { Profile } from "@/lib/profile";
import { saveDisplayName, uploadAvatar, applyAvatarUrl, clearAvatarFolder } from "@/lib/profile";

function initials(name: string | null, email: string | null): string {
  const base = (name || email || "?").trim();
  const parts = base.split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || base[0].toUpperCase();
}

export function ProfileSection({
  profile,
  onChange,
}: {
  profile: Profile;
  onChange: (p: Profile) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(profile.display_name ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function pickAvatar(file: File) {
    if (file.size > 5 * 1024 * 1024) { setErr("Image must be under 5MB."); return; }
    setBusy(true); setErr(null);
    try {
      const url = await uploadAvatar(profile.id, file);
      await applyAvatarUrl(profile.id, url);
      onChange({ ...profile, avatar_url: url });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function removeAvatar() {
    setBusy(true); setErr(null);
    try {
      await clearAvatarFolder(profile.id);
      await applyAvatarUrl(profile.id, null);
      onChange({ ...profile, avatar_url: null });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveName() {
    setBusy(true); setErr(null);
    try {
      await saveDisplayName(profile.id, name.trim());
      onChange({ ...profile, display_name: name.trim() });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const loginLabel = profile.login_method === "google" ? "Google" : "Email";

  return (
    <section className="rounded-3xl border border-border/60 bg-card p-6">
      <div className="flex items-center gap-5">
        <div className="relative">
          {profile.avatar_url ? (
            <img src={profile.avatar_url} alt="" className="h-20 w-20 rounded-full object-cover" />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary text-2xl font-bold text-foreground/70">
              {initials(profile.display_name, profile.email)}
            </div>
          )}
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}
              className="rounded-full border border-border bg-secondary px-4 py-2 text-xs font-bold uppercase tracking-wider hover:border-primary disabled:opacity-50">
              {profile.avatar_url ? "Replace photo" : "Add photo"}
            </button>
            {profile.avatar_url && (
              <button type="button" disabled={busy} onClick={removeAvatar}
                className="rounded-full border border-border px-4 py-2 text-xs font-bold uppercase tracking-wider hover:border-primary disabled:opacity-50">
                Remove
              </button>
            )}
          </div>
          <span className="inline-block rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-muted-foreground">
            Signed in with {loginLabel}
          </span>
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void pickAvatar(f); e.target.value = ""; }} />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Display name</span>
          <input value={name} onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="w-full rounded-2xl border border-border bg-background/70 px-5 py-3 text-sm focus:border-primary focus:outline-none" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Email</span>
          <input value={profile.email ?? ""} disabled
            className="w-full rounded-2xl border border-border bg-secondary px-5 py-3 text-sm text-muted-foreground" />
        </label>
      </div>
      {err && <p className="mt-3 text-sm text-destructive">{err}</p>}
      <button type="button" onClick={saveName} disabled={busy || name.trim() === (profile.display_name ?? "")}
        className="mt-4 rounded-full bg-primary px-5 py-2.5 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90 disabled:opacity-50">
        Save name
      </button>
    </section>
  );
}
