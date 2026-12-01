import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { AuthProvider, useAuth } from "./AuthContext";

function SessionProbe() {
  const { user, login } = useAuth();

  return (
    <>
      <button onClick={() => login({ id: "tenant-1", role: "TENANT" }, "test-token")}>
        Sign in
      </button>
      <span data-testid="session-state">{user ? "authenticated" : "signed out"}</span>
    </>
  );
}

describe("AuthContext idle timeout", () => {
  beforeEach(() => {
    localStorage.clear();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    localStorage.clear();
  });

  it("clears the session after 15 minutes without activity", () => {
    render(<AuthProvider><SessionProbe /></AuthProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    act(() => {
      jest.advanceTimersByTime(15 * 60 * 1000);
    });

    expect(screen.getByTestId("session-state").textContent).toBe("signed out");
    expect(localStorage.getItem("nyumbaiq-auth-token")).toBeNull();
  });

  it("extends the session when the user returns before the timeout", () => {
    render(<AuthProvider><SessionProbe /></AuthProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    act(() => {
      jest.advanceTimersByTime(14 * 60 * 1000);
    });
    fireEvent.pointerDown(window);

    act(() => {
      jest.advanceTimersByTime(14 * 60 * 1000);
    });
    expect(screen.getByTestId("session-state").textContent).toBe("authenticated");

    act(() => {
      jest.advanceTimersByTime(60 * 1000);
    });
    expect(screen.getByTestId("session-state").textContent).toBe("signed out");
  });
});
