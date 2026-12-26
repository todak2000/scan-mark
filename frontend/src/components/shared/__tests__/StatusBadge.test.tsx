import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusBadge } from "@/components/shared/StatusBadge";

describe("StatusBadge", () => {
  it("renders the default label for present status", () => {
    render(<StatusBadge variant="present" />);
    expect(screen.getByText("Present")).toBeInTheDocument();
  });

  it("renders a custom label when provided", () => {
    render(<StatusBadge variant="duplicate" label="Already Scanned" />);
    expect(screen.getByText("Already Scanned")).toBeInTheDocument();
  });
});
