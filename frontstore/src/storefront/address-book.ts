export type Address = {
  id: string;
  label: string;
  name: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone?: string;
  is_default: boolean;
};

export type AddressDraft = Omit<Address, "id" | "is_default">;

export const MAX_ADDRESSES = 3;

export function addAddress(list: Address[], draft: AddressDraft): Address[] {
  if (list.length >= MAX_ADDRESSES) {
    throw new Error(`You can save at most ${MAX_ADDRESSES} addresses.`);
  }
  const entry: Address = { ...draft, id: crypto.randomUUID(), is_default: list.length === 0 };
  return [...list, entry];
}

export function updateAddress(list: Address[], id: string, patch: Partial<AddressDraft>): Address[] {
  return list.map((a) => (a.id === id ? { ...a, ...patch, id: a.id, is_default: a.is_default } : a));
}

export function removeAddress(list: Address[], id: string): Address[] {
  const removed = list.find((a) => a.id === id);
  const next = list.filter((a) => a.id !== id);
  if (removed?.is_default && next.length > 0 && !next.some((a) => a.is_default)) {
    next[0] = { ...next[0], is_default: true };
  }
  return next;
}

export function setDefault(list: Address[], id: string): Address[] {
  return list.map((a) => ({ ...a, is_default: a.id === id }));
}

export function getDefault(list: Address[]): Address | null {
  return list.find((a) => a.is_default) ?? list[0] ?? null;
}
