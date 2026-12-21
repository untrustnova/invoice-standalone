import { describe, it, expect } from "vitest";
import { 
  calculateSubtotal, 
  calculateDiscountAmount, 
  calculateTaxAmount, 
  calculateTotal,
  calculateNetProfit,
  calculateStudioShare,
  calculateTeamShare,
  calculateIndividualShare
} from "./calculations";

describe("Financial Calculations Helpers", () => {
  describe("calculateSubtotal", () => {
    it("should sum item quantity * unitPrice correctly", () => {
      const items = [
        { quantity: 2, unitPrice: 150000 },
        { quantity: 1, unitPrice: 200000 },
        { quantity: 5, unitPrice: 10000 }
      ];
      expect(calculateSubtotal(items)).toBe(300000 + 200000 + 50000); // 550000
    });

    it("should handle empty items array", () => {
      expect(calculateSubtotal([])).toBe(0);
    });
  });

  describe("calculateDiscountAmount", () => {
    it("should calculate percentage discount correctly", () => {
      expect(calculateDiscountAmount(100000, 10, "percent")).toBe(10000);
    });

    it("should return fixed discount directly", () => {
      expect(calculateDiscountAmount(100000, 15000, "fixed")).toBe(15000);
    });

    it("should handle 0 discount", () => {
      expect(calculateDiscountAmount(100000, 0, "percent")).toBe(0);
      expect(calculateDiscountAmount(100000, 0, "fixed")).toBe(0);
    });
  });

  describe("calculateTaxAmount", () => {
    it("should calculate tax rate against net amount correctly", () => {
      const subtotal = 500000;
      const discount = 50000;
      const taxRate = 11; // 11% VAT
      const net = subtotal - discount; // 450000
      expect(calculateTaxAmount(subtotal, discount, taxRate)).toBe(net * 0.11); // 49500
    });

    it("should handle 0 tax rate", () => {
      expect(calculateTaxAmount(100000, 10000, 0)).toBe(0);
    });
  });

  describe("calculateTotal", () => {
    it("should correctly compute total: subtotal - discount + tax", () => {
      const subtotal = 100000;
      const discount = 10000;
      const tax = 9900;
      expect(calculateTotal(subtotal, discount, tax)).toBe(99900);
    });
  });

  describe("Internal Split Calculations (untustnova addon)", () => {
    it("should compute Net Profit (Gross - Operational) correctly", () => {
      expect(calculateNetProfit(100000000, 15000000)).toBe(85000000);
    });

    it("should calculate Studio Share portion correctly", () => {
      expect(calculateStudioShare(85000000, 25)).toBe(21250000);
    });

    it("should calculate Team Share portion correctly", () => {
      expect(calculateTeamShare(85000000, 75)).toBe(63750000);
    });

    it("should divide Team Share equally among 5 members", () => {
      expect(calculateIndividualShare(63750000)).toBe(12750000);
    });
  });
});
