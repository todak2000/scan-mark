/**
 * Phase 9.2: Login page smoke tests.
 * Verifies the login form renders, accepts input, and submits.
 */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  mockReplace,
  renderWithProviders,
  resetMocks,
  setMockAuth,
} from "./test-helpers";

import LoginPage from "@/app/(auth)/login/page";

/* Mock api.get for /api/users/me after sign-in */
vi.mock("@/lib/api", () => ({
  api: {
    get: vi.fn().mockResolvedValue({
      uid: "admin-uid",
      email: "admin@scanmark.test",
      full_name: "Admin User",
      role: "admin",
      is_active: true,
      created_at: null,
    }),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  ApiError: class ApiError extends Error {
    status: number;
    errorCode: string;
    constructor(status: number, errorCode: string, message: string) {
      super(message);
      this.status = status;
      this.errorCode = errorCode;
    }
  },
}));

describe("LoginPage", () => {
  beforeEach(() => {
    resetMocks();
    setMockAuth(null);
  });

  it("renders the ScanMark heading and sign-in form", () => {
    renderWithProviders(<LoginPage />);
    expect(screen.getByRole("heading", { name: /scanmark/i })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(document.getElementById("password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sign in/i })).toBeInTheDocument();
  });

  it("accepts user input in email and password fields", () => {
    renderWithProviders(<LoginPage />);
    const emailInput = screen.getByLabelText("Email") as HTMLInputElement;
    const passwordInput = document.getElementById("password") as HTMLInputElement;

    fireEvent.change(emailInput, { target: { value: "admin@scanmark.test" } });
    fireEvent.change(passwordInput, { target: { value: "Secret123!" } });

    expect(emailInput.value).toBe("admin@scanmark.test");
    expect(passwordInput.value).toBe("Secret123!");
  });

  it("submits the form and redirects admin to /admin", async () => {
    setMockAuth({
      uid: "admin-uid",
      email: "admin@scanmark.test",
      role: "admin",
    });

    renderWithProviders(<LoginPage />);
    const emailInput = screen.getByLabelText("Email");
    const passwordInput = document.getElementById("password")!;
    const submitBtn = screen.getByRole("button", { name: /sign in/i });

    fireEvent.change(emailInput, { target: { value: "admin@scanmark.test" } });
    fireEvent.change(passwordInput, { target: { value: "Secret123!" } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/admin");
    });
  });

  it("renders forgot password link", () => {
    renderWithProviders(<LoginPage />);
    expect(screen.getByText(/forgot password/i)).toBeInTheDocument();
  });
});
