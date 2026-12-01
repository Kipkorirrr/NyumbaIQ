import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import SuperAdminDashboard from "./SuperAdminDashboard";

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

describe("SuperAdminDashboard AI status contrast", () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ user: { name: "Admin" } });
    api.get.mockImplementation(path => {
      if (path === "/admin/platform/summary") {
        return Promise.resolve({ data: { propertiesByCity: [] } });
      }
      if (path === "/admin/platform/organizations") {
        return Promise.resolve({ data: { organizations: [] } });
      }
      return Promise.resolve({ data: { status: "ok" } });
    });
  });

  it("uses high-contrast text on an emerald AI status card", async () => {
    render(<SuperAdminDashboard />);
    const renderedDescription = await screen.findByText("FastAPI bridge responded successfully.");
    expect(renderedDescription).toHaveStyle({ color: "#042F2E" });
    expect(renderedDescription.parentElement).toHaveStyle({
      backgroundColor: "#D1FAE5",
      borderColor: "#10B981"
    });
  });
});
