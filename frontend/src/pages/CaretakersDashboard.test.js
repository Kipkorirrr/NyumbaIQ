import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import api from "../api";
import CaretakersDashboard from "./CaretakersDashboard";

jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn()
}), { virtual: true });

jest.mock("../api", () => ({
  __esModule: true,
  default: { get: jest.fn() }
}));

describe("CaretakersDashboard income metric", () => {
  beforeEach(() => {
    api.get.mockImplementation(path => {
      if (path.startsWith("/caretaker/stats")) {
        return Promise.resolve({ data: { totalTenants: 1, totalProperties: 1, totalPayments: 0, totalAmountCollected: 0 } });
      }
      if (path.startsWith("/caretaker/payments")) {
        return Promise.resolve({
          data: [
            { _id: "paid-1", amount: 12500, type: "rent", status: "completed", tenant: { name: "Alex" } },
            { _id: "pending-1", amount: 5000, type: "rent", status: "pending", tenant: { name: "Sam" } },
            { _id: "water-1", amount: 300, type: "water", status: "completed", tenant: { name: "Lee" } }
          ]
        });
      }
      if (path === "/caretaker/properties") return Promise.resolve({ data: [{ _id: "property-1", name: "Maple Court" }] });
      if (path === "/caretaker/maintenance-requests") return Promise.resolve({ data: [] });
      if (path === "/caretaker/notices") return Promise.resolve({ data: [] });
      if (path === "/leads") return Promise.resolve({ data: { leads: [] } });
      if (path === "/expenses") return Promise.resolve({ data: [] });
      return Promise.resolve({ data: [] });
    });
  });

  it("sums completed rent payments rather than relying on a stale stats total", async () => {
    render(<CaretakersDashboard />);

    await waitFor(() => {
      expect(screen.getByText("Total income").parentElement).toHaveTextContent("KES 12,500");
    });
  });
});
