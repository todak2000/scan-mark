/**
 * Phase 9.2: OfflineIndicator smoke test.
 * Verifies the offline banner appears/disappears on network events.
 */
import { render, screen, act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OfflineIndicator } from "@/components/shared/OfflineIndicator";

describe("OfflineIndicator", () => {
  let onlineGetter: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    onlineGetter = vi.spyOn(navigator, "onLine", "get");
    onlineGetter.mockReturnValue(true);
  });

  it("renders nothing when the browser is online", () => {
    const { container } = render(<OfflineIndicator />);
    expect(container.querySelector("[role='alert']")).toBeNull();
  });

  it("shows offline banner when navigator.onLine is false on mount", () => {
    onlineGetter.mockReturnValue(false);
    render(<OfflineIndicator />);
    expect(screen.getByRole("alert")).toHaveTextContent(/you are offline/i);
  });

  it("shows offline banner when the offline event fires", () => {
    render(<OfflineIndicator />);
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/you are offline/i);
  });

  it("shows reconnected banner when the online event fires after offline", () => {
    render(<OfflineIndicator />);
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/back online/i);
  });
});
