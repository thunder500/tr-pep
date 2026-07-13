import { describe, it, expect } from "vitest";
import {
  addAddress, updateAddress, removeAddress, setDefault, getDefault,
  MAX_ADDRESSES, type AddressDraft,
} from "./address-book";

const draft = (over: Partial<AddressDraft> = {}): AddressDraft => ({
  label: "Home", name: "Jane", address1: "1 St", city: "Town",
  state: "CA", zip: "90001", country: "USA", ...over,
});

describe("address-book", () => {
  it("first added address becomes default", () => {
    const list = addAddress([], draft());
    expect(list).toHaveLength(1);
    expect(list[0].is_default).toBe(true);
    expect(list[0].id).toBeTruthy();
  });

  it("second added address is not default", () => {
    const list = addAddress(addAddress([], draft()), draft({ label: "Work" }));
    expect(list).toHaveLength(2);
    expect(list.filter((a) => a.is_default)).toHaveLength(1);
    expect(list[0].is_default).toBe(true);
  });

  it("throws when adding beyond MAX_ADDRESSES", () => {
    let list = addAddress([], draft());
    list = addAddress(list, draft());
    list = addAddress(list, draft());
    expect(list).toHaveLength(MAX_ADDRESSES);
    expect(() => addAddress(list, draft())).toThrow();
  });

  it("setDefault moves the default flag to exactly one address", () => {
    let list = addAddress(addAddress([], draft()), draft({ label: "Work" }));
    list = setDefault(list, list[1].id);
    expect(list[0].is_default).toBe(false);
    expect(list[1].is_default).toBe(true);
    expect(list.filter((a) => a.is_default)).toHaveLength(1);
  });

  it("removing the default promotes the first remaining address", () => {
    let list = addAddress(addAddress([], draft()), draft({ label: "Work" }));
    const defaultId = list[0].id;
    list = removeAddress(list, defaultId);
    expect(list).toHaveLength(1);
    expect(list[0].is_default).toBe(true);
  });

  it("updateAddress changes fields but preserves id and default flag", () => {
    let list = addAddress([], draft());
    const id = list[0].id;
    list = updateAddress(list, id, { city: "Newtown" });
    expect(list[0].id).toBe(id);
    expect(list[0].city).toBe("Newtown");
    expect(list[0].is_default).toBe(true);
  });

  it("getDefault returns the default or first or null", () => {
    expect(getDefault([])).toBeNull();
    const list = addAddress([], draft());
    expect(getDefault(list)?.id).toBe(list[0].id);
  });
});
