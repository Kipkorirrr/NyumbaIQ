import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import AppShell from "./AppShell";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { useLocation } from "react-router-dom";

jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
  useLocation: jest.fn()
}), { virtual: true });

jest.mock("../context/AuthContext", () => ({
  useAuth: jest.fn()
}));

jest.mock("../context/ThemeContext", () => ({
  useAppTheme: () => ({ mode: "light", toggleMode: jest.fn() })
}));

describe("AppShell role-scoped navigation", () => {
  beforeEach(() => {
    useLocation.mockReturnValue({ pathname: "/portal/tenant" });
    useAuth.mockReturnValue({ user: { role: "TENANT" }, logout: jest.fn() });
  });

  it("shows tenant navigation without landlord or caretaker operational links", () => {
    render(<AppShell><div>Portal content</div></AppShell>);

    expect(screen.getByText("Payments")).toBeInTheDocument();
    expect(screen.getByText("Notices")).toBeInTheDocument();
    expect(screen.getByText("Profile")).toBeInTheDocument();
    expect(screen.queryByText("Viewing inquiries")).not.toBeInTheDocument();
    expect(screen.queryByText("Properties")).not.toBeInTheDocument();
  });

  it("shows landlord-only operational links for landlord accounts", () => {
    useAuth.mockReturnValue({ user: { role: "ORG_OWNER" }, logout: jest.fn() });
    useLocation.mockReturnValue({ pathname: "/portal/landlord" });

    render(<AppShell><div>Portal content</div></AppShell>);

    expect(screen.getByText("Properties")).toBeInTheDocument();
    expect(screen.getByText("AI insights")).toBeInTheDocument();
    expect(screen.queryByText("Notices")).not.toBeInTheDocument();
    expect(screen.queryByText("Landlord governance")).not.toBeInTheDocument();
  });
});
