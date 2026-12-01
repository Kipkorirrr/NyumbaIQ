import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import api from "../../api.js";
import { useAuth } from "../../context/AuthContext";
import MaintenanceList from "./MaintenanceList";

jest.mock("../../api.js", () => ({
  __esModule: true,
  default: { get: jest.fn() }
}));

jest.mock("../../context/AuthContext", () => ({
  useAuth: jest.fn()
}));

describe("MaintenanceList", () => {
  it("renders requests returned in the landlord API response object", async () => {
    useAuth.mockReturnValue({ user: { role: "ORG_OWNER" } });
    api.get.mockResolvedValue({
      data: {
        requests: [{
          _id: "request-1",
          tenant: { name: "Alex Tenant" },
          unit: { number: "4" },
          property: { name: "Maple Court" },
          description: "Leaking tap",
          status: "pending",
          createdAt: "2026-11-30T00:00:00.000Z"
        }]
      }
    });

    render(<MaintenanceList />);

    expect(await screen.findByText("Leaking tap")).toBeInTheDocument();
    expect(screen.getByText("Alex Tenant")).toBeInTheDocument();
  });
});
