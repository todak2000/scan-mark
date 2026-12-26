/**
 * Phase 9.2: RoleGuard smoke test.
 * Verifies that the guard renders children for the correct role
 * and redirects for wrong roles.
 */
import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import {
  mockReplace,
  renderWithProviders,
  resetMocks,
  setMockAuth,
} from "./test-helpers";

import { RoleGuard } from "@/components/shared/RoleGuard";

const NAV_ITEMS = [{ label: "Dashboard", href: "/admin", icon: () => null }];

describe("RoleGuard", () => {
  beforeEach(() => {
    resetMocks();
  });

  it("renders children when the user role matches allowedRole", () => {
    setMockAuth({ uid: "admin-uid", email: "admin@scanmark.test", role: "admin" });

    renderWithProviders(
      <RoleGuard allowedRole="admin" navItems={NAV_ITEMS}>
        <div data-testid="admin-content">Admin Content</div>
      </RoleGuard>,
    );

    expect(screen.getByTestId("admin-content")).toBeInTheDocument();
  });

  it("redirects to login when user is null", async () => {
    setMockAuth(null);

    renderWithProviders(
      <RoleGuard allowedRole="admin" navItems={NAV_ITEMS}>
        <div data-testid="admin-content">Admin Content</div>
      </RoleGuard>,
    );

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });
  });

  it("redirects a lecturer away from admin guard", async () => {
    setMockAuth({ uid: "lec-uid", email: "lec@scanmark.test", role: "lecturer" });

    renderWithProviders(
      <RoleGuard allowedRole="admin" navItems={NAV_ITEMS}>
        <div data-testid="admin-content">Admin Content</div>
      </RoleGuard>,
    );

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/lecturer");
    });
  });
});
