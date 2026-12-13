import { describe, expect, it } from "vitest";
import { buildSearchFilters, emptyFilterForm } from "./event.filters";

describe("buildSearchFilters", () => {
  it("sends no filters for an empty form", () => {
    expect(buildSearchFilters(emptyFilterForm)).toEqual({ ok: true, filters: {} });
  });

  it("trims text filters and leaves blank ones out", () => {
    expect(buildSearchFilters({ ...emptyFilterForm, name: "  jazz ", venue: "   " })).toEqual({
      ok: true,
      filters: { name: "jazz" },
    });
  });

  it("turns dates into whole local days, inclusive at both ends", () => {
    const result = buildSearchFilters({ ...emptyFilterForm, fromDate: "2027-01-10", toDate: "2027-01-12" });

    expect(result).toEqual({
      ok: true,
      filters: {
        from: new Date("2027-01-10T00:00:00").toISOString(),
        to: new Date("2027-01-12T23:59:59.999").toISOString(),
      },
    });
  });

  it("converts rupee prices to paise", () => {
    expect(buildSearchFilters({ ...emptyFilterForm, minPrice: "499.50", maxPrice: "1500" })).toEqual({
      ok: true,
      filters: { minPrice: 49950, maxPrice: 150000 },
    });
  });

  it.each([
    ["a start date after the end date", { fromDate: "2027-02-01", toDate: "2027-01-01" }],
    ["a minimum price above the maximum", { minPrice: "900", maxPrice: "100" }],
    ["a non-numeric price", { minPrice: "abc" }],
    ["a negative price", { maxPrice: "-5" }],
    ["a price with three decimals", { minPrice: "1.999" }],
  ])("rejects %s before calling the API", (_label, overrides) => {
    expect(buildSearchFilters({ ...emptyFilterForm, ...overrides }).ok).toBe(false);
  });
});