import type { EventSearchFilters } from "../api/api.client";
import { rupeesToPaise } from "../formatting";

export type FilterFormValues = {
  name: string;
  venue: string;
  category: string;
  fromDate: string;
  toDate: string;
  minPrice: string;
  maxPrice: string;
};

export const emptyFilterForm: FilterFormValues = {
  name: "",
  venue: "",
  category: "",
  fromDate: "",
  toDate: "",
  minPrice: "",
  maxPrice: "",
};

export type FilterResult = { ok: true; filters: EventSearchFilters } | { ok: false; error: string };

/** "YYYY-MM-DD" + local time → UTC ISO instant, or null if the date is invalid. */
function localInstant(date: string, time: string): string | null {
  const value = new Date(`${date}T${time}`);
  return Number.isNaN(value.getTime()) ? null : value.toISOString();
}

/**
 * Turns the filter form into API filters. Blank fields are left out.
 * Dates are whole local days (from = start of day, to = end of day),
 * matching the backend's inclusive range; prices are entered in rupees.
 */
export function buildSearchFilters(form: FilterFormValues): FilterResult {
  const filters: EventSearchFilters = {};

  for (const field of ["name", "venue", "category"] as const) {
    const value = form[field].trim();
    if (value !== "") {
      filters[field] = value;
    }
  }

  if (form.fromDate !== "") {
    const from = localInstant(form.fromDate, "00:00:00");
    if (from === null) {
      return { ok: false, error: "Enter a valid start date." };
    }
    filters.from = from;
  }
  if (form.toDate !== "") {
    const to = localInstant(form.toDate, "23:59:59.999");
    if (to === null) {
      return { ok: false, error: "Enter a valid end date." };
    }
    filters.to = to;
  }
  if (filters.from !== undefined && filters.to !== undefined && filters.from > filters.to) {
    return { ok: false, error: "The start date must be on or before the end date." };
  }

  for (const [formField, apiField] of [
    ["minPrice", "minPrice"],
    ["maxPrice", "maxPrice"],
  ] as const) {
    if (form[formField].trim() !== "") {
      const paise = rupeesToPaise(form[formField]);
      if (paise === null) {
        return { ok: false, error: "Prices must be rupee amounts, such as 499 or 499.50." };
      }
      filters[apiField] = paise;
    }
  }
  if (filters.minPrice !== undefined && filters.maxPrice !== undefined && filters.minPrice > filters.maxPrice) {
    return { ok: false, error: "The minimum price must not be above the maximum price." };
  }

  return { ok: true, filters };
}