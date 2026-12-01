import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import TenantsDashboard from "./TenantsDashboard";

jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn()
}), { virtual: true });

jest.mock("../api", () => ({
  __esModule: true,
  default: { get: jest.fn() }
}));

jest.mock("../context/AuthContext", () => ({
  useAuth: jest.fn()
}));

describe("TenantsDashboard payment metrics", () => {
  beforeEach(() => {
    const month = new Date().toISOString().slice(0, 7);
    useAuth.mockReturnValue({ user: { _id: "tenant-1" }, token: "token" });
    api.get.mockImplementation(path => {
      if (path === "/tenants/me") {
        return Promise.resolve({
          data: {
            name: "Alex Tenant",
            propertyName: "Maple Court",
            unitNumber: "4",
            unitType: "1-Bed",
            leasePeriod: "12 months",
            rentAmount: 12000,
            paymentStatus: "Pending"
          }
        });
      }
      if (path === "/receipts") {
        return Promise.resolve({ data: [{ month, type: "rent", status: "completed" }] });
      }
      return Promise.resolve({ data: [] });
    });
  });

  it("shows a paid badge for a completed current-month payment and formats lease periods once", async () => {
    render(<TenantsDashboard />);

    expect(await screen.findByText("Paid")).toBeInTheDocument();
    expect(screen.getByText("12 months")).toBeInTheDocument();
    expect(screen.queryByText("12 months months")).not.toBeInTheDocument();
  });
});
