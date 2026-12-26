/**
 * Phase 9.2: Student dashboard smoke test.
 * Verifies the student dashboard renders barcode, AP, and attendance sections.
 */
import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  renderWithProviders,
  resetMocks,
  setMockAuth,
} from "./test-helpers";

import StudentDashboardPage from "@/app/student/dashboard/page";

vi.mock("@/lib/api", () => ({
  api: {
    get: vi.fn().mockImplementation((path: string) => {
      if (path.includes("/api/students/")) {
        return Promise.resolve({
          student_id: "STU-1",
          full_name: "Ada Lovelace",
          matric_number: "210401001",
          is_active: true,
          active_barcode_id: "ST-ABCD2345",
        });
      }
      if (path.includes("/api/attendance/student/")) {
        return Promise.resolve({
          overall_attendance_percentage: 75.0,
          courses: [
            {
              course_id: "CRS-1",
              course_code: "CSC 401",
              course_title: "AI",
              attendance_percentage: 75.0,
              sessions_attended: 3,
              sessions_counted: 4,
            },
          ],
          records: [
            {
              record_id: "SES-1_STU-1",
              session_id: "SES-1",
              course_code: "CSC 401",
              session_title: "Week 1",
              scanned_at: "2026-01-10T09:30:00Z",
            },
          ],
        });
      }
      return Promise.resolve({});
    }),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  ApiError: class ApiError extends Error {},
}));

describe("StudentDashboardPage", () => {
  beforeEach(() => {
    resetMocks();
    setMockAuth({ uid: "STU-1", email: "student@scanmark.test", role: "student" });
  });

  it("renders the Student Dashboard heading", () => {
    renderWithProviders(<StudentDashboardPage />);
    expect(screen.getByText("Student Dashboard")).toBeInTheDocument();
  });

  it("renders KPI card labels", () => {
    renderWithProviders(<StudentDashboardPage />);
    expect(screen.getByText("Overall AP")).toBeInTheDocument();
    expect(screen.getByText("Courses Enrolled")).toBeInTheDocument();
    // "Sessions Attended" appears as both a KPI label and a table header
    expect(screen.getAllByText("Sessions Attended").length).toBeGreaterThanOrEqual(1);
  });

  it("renders Enrolled Courses and Attendance History sections", () => {
    renderWithProviders(<StudentDashboardPage />);
    expect(screen.getByText("Enrolled Courses")).toBeInTheDocument();
    expect(screen.getByText("Attendance History")).toBeInTheDocument();
  });

  it("displays the student barcode view after data loads", async () => {
    renderWithProviders(<StudentDashboardPage />);
    await waitFor(() => {
      expect(screen.getByText(/Ada Lovelace/i)).toBeInTheDocument();
    });
  });
});
