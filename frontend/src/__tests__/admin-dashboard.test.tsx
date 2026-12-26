/**
 * Phase 9.2: Admin dashboard smoke test.
 * Verifies the admin dashboard renders KPI cards and recent students table.
 */
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  renderWithProviders,
  resetMocks,
  setMockAuth,
} from "./test-helpers";

import AdminDashboardPage from "@/app/admin/page";

vi.mock("@/lib/api", () => ({
  api: {
    get: vi.fn().mockImplementation((path: string) => {
      if (path.includes("/api/students")) {
        return Promise.resolve({
          items: [
            {
              student_id: "STU-1",
              full_name: "Ada Lovelace",
              matric_number: "210401001",
              is_active: true,
              created_at: "2026-01-10T09:00:00Z",
            },
          ],
          total: 25,
          page: 1,
          page_size: 5,
        });
      }
      if (path.includes("/api/lecturers")) {
        return Promise.resolve({ items: [], total: 8, page: 1, page_size: 1 });
      }
      return Promise.resolve({});
    }),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  ApiError: class ApiError extends Error {},
}));

describe("AdminDashboardPage", () => {
  beforeEach(() => {
    resetMocks();
    setMockAuth({ uid: "admin-uid", email: "admin@scanmark.test", role: "admin" });
  });

  it("renders the Admin Dashboard heading", () => {
    renderWithProviders(<AdminDashboardPage />);
    expect(screen.getByText("Admin Dashboard")).toBeInTheDocument();
  });

  it("renders all four KPI labels", async () => {
    renderWithProviders(<AdminDashboardPage />);
    expect(screen.getByText("Total Students")).toBeInTheDocument();
    expect(screen.getByText("Total Lecturers")).toBeInTheDocument();
    expect(screen.getByText("Active Courses")).toBeInTheDocument();
    expect(screen.getByText("Average AP")).toBeInTheDocument();
  });

  it("renders the Recent Students section", () => {
    renderWithProviders(<AdminDashboardPage />);
    expect(screen.getByText("Recent Students")).toBeInTheDocument();
  });
});
