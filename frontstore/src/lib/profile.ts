import { supabaseBrowser } from "@customer";
import type { Address } from "@/storefront/address-book";

export type Profile = {
  id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
  login_method: string | null;
  addresses: Address[];
};

const COLUMNS = "id, email, display_name, avatar_url, login_method, addresses";

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabaseBrowser
    .from("profiles")
    .select(COLUMNS)
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { ...data, addresses: (data.addresses ?? []) as Address[] } as Profile;
}

export async function saveAddresses(userId: string, addresses: Address[]): Promise<void> {
  const { error } = await supabaseBrowser
    .from("profiles")
    .update({ addresses, updated_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) throw new Error(error.message);
}

export async function saveDisplayName(userId: string, displayName: string): Promise<void> {
  const { error } = await supabaseBrowser
    .from("profiles")
    .update({ display_name: displayName, updated_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) throw new Error(error.message);
}

export async function clearAvatarFolder(userId: string): Promise<void> {
  const { data } = await supabaseBrowser.storage.from("avatars").list(userId);
  const paths = (data ?? []).map((f) => `${userId}/${f.name}`);
  if (paths.length) await supabaseBrowser.storage.from("avatars").remove(paths);
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${userId}/avatar-${Date.now()}.${ext}`;
  await clearAvatarFolder(userId);
  const { error } = await supabaseBrowser.storage
    .from("avatars")
    .upload(path, file, { upsert: true, contentType: file.type });
  if (error) throw new Error(error.message);
  return supabaseBrowser.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}

export async function applyAvatarUrl(userId: string, url: string | null): Promise<void> {
  const { error } = await supabaseBrowser
    .from("profiles")
    .update({ avatar_url: url, updated_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) throw new Error(error.message);
  // Mirror to auth metadata so the header can read it from the session.
  await supabaseBrowser.auth.updateUser({ data: { avatar_url: url } }).catch(() => {});
}
