import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import DashboardPage from "@/app/page";

vi.mock("next/link", () => ({
  default: ({ children, ...props }: { children: React.ReactNode; href: string }) => (
    <a {...props}>{children}</a>
  ),
}));

describe("DashboardPage", () => {
  it("renders the Bid Intelligence heading", () => {
    render(<DashboardPage />);
    const headings = screen.getAllByRole("heading", { name: /bid intelligence/i });
    expect(headings.length).toBeGreaterThanOrEqual(1);
  });

  it("renders the New Project button", () => {
    render(<DashboardPage />);
    const buttons = screen.getAllByRole("button", { name: /new project/i });
    expect(buttons.length).toBeGreaterThanOrEqual(1);
  });

  it("renders the mock project card", () => {
    render(<DashboardPage />);
    expect(screen.getAllByText(/Ruwais Gas Processing Unit/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Arabian Gulf Energy Corp/i).length).toBeGreaterThanOrEqual(1);
  });
});
