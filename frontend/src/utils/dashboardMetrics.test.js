import {
  formatLeasePeriod,
  hasCompletedRentPaymentForMonth,
  sumCompletedRentPayments
} from "./dashboardMetrics";

describe("dashboard metrics", () => {
  it("formats lease periods without repeating the unit", () => {
    expect(formatLeasePeriod("12")).toBe("12 months");
    expect(formatLeasePeriod("12 months")).toBe("12 months");
    expect(formatLeasePeriod("12 months months")).toBe("12 months");
    expect(formatLeasePeriod("1 month")).toBe("1 month");
  });

  it("sums only completed rent payments", () => {
    expect(sumCompletedRentPayments([
      { amount: 12000, status: "completed", type: "rent" },
      { amount: 5000, status: "PAID", type: "rent" },
      { amount: 3000, status: "pending", type: "rent" },
      { amount: 900, status: "completed", type: "water" },
      {
        amount: 10950,
        status: "completed",
        items: [
          { category: "RENT", amount: 10000 },
          { category: "WATER", amount: 650 },
          { category: "GARBAGE", amount: 300 }
        ]
      }
    ])).toBe(27000);
  });

  it("recognizes a completed rent payment only for the current month", () => {
    const payments = [
      { month: "2026-10", status: "completed", type: "rent" },
      { month: "2026-11", status: "completed", type: "water" },
      { month: "2026-11", status: "completed", items: [{ category: "WATER", amount: 650 }] }
    ];

    expect(hasCompletedRentPaymentForMonth(payments, "2026-11")).toBe(false);
    expect(hasCompletedRentPaymentForMonth([
      ...payments,
      { month: "2026-11", status: "completed", type: "rent" }
    ], "2026-11")).toBe(true);
    expect(hasCompletedRentPaymentForMonth([
      ...payments,
      { month: "2026-11", status: "completed", items: [{ category: "RENT", amount: 10000 }] }
    ], "2026-11")).toBe(true);
  });
});
