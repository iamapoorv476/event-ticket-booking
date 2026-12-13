import { describe, expect, it } from "vitest";
import { formatPaise, paiseToRupeesInput, rupeesToPaise } from "./formatting";

describe("money formatting", () => {
  it("shows whole rupees without decimals, with Indian digit grouping", () => {
    expect(formatPaise(150000)).toBe("₹1,500");
    expect(formatPaise(10_000_000)).toBe("₹1,00,000");
  });

  it("shows paise when there are any", () => {
    expect(formatPaise(49950)).toBe("₹499.50");
  });

  it("parses rupee input to integer paise without floating-point drift", () => {
    expect(rupeesToPaise("499.50")).toBe(49950);
    expect(rupeesToPaise("0.29")).toBe(29);
    expect(rupeesToPaise("1.999")).toBeNull();
  });

  it("round-trips paise to editable rupee text", () => {
    expect(paiseToRupeesInput(150000)).toBe("1500");
    expect(paiseToRupeesInput(49950)).toBe("499.50");
  });
});