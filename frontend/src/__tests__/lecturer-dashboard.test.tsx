/**
 * Phase 9.2: Lecturer dashboard smoke test.
 * Verifies the lecturer dashboard renders KPI cards and scan link.
 */
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  renderWithProviders,
  resetMocks,
  setMockAuth,
} from "./test-helpers";

import LecturerDashboardPage from "@/app/lecturer/page";

vi.mock("@/lib/api", () => ({
  api: {
    get: vi.fn().mockImplementation((path: string) => {
      if (path.includes("/api/courses")) {
        return Promise.resolve([
          { course_id: "CRS-1", course_code: "CSC 401", course_title: "AI", lecturer_id: "LEC-1" },
        ]);
      }
      if (path.includes("/api/sessions")) {
        return Promise.resolve([
          { session_id: "SES-1", course_id: "CRS-1", status: "active", title: "Week 1" },
        ]);
      }
      return Promise.resolve({});
    }),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  ApiError: class ApiError extends Error {},
}));

describe("LecturerDashboardPage", () => {
  beforeEach(() => {
    resetMocks();
    setMockAuth({ uid: "lec-uid", email: "lecturer@scanmark.test", role: "lecturer" });
  });

  it("renders the Lecturer Dashboard heading", () => {
    renderWithProviders(<LecturerDashboardPage />);
    expect(screen.getByText("Lecturer Dashboard")).toBeInTheDocument();
  });

  it("renders KPI labels", () => {
    renderWithProviders(<LecturerDashboardPage />);
    expect(screen.getByText("Assigned Courses")).toBeInTheDocument();
    expect(screen.getByText("Active Sessions")).toBeInTheDocument();
  });

  it("renders a Scan Attendance action link", () => {
    renderWithProviders(<LecturerDashboardPage />);
    const scanLink = screen.getByRole("link", { name: /scan attendance/i });
    expect(scanLink).toBeInTheDocument();
    expect(scanLink).toHaveAttribute("href", "/lecturer/scan");
  });
});
