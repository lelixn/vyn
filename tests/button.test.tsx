// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";

describe("Button", () => {
  it("renders a callable action button", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick} variant="signal">Publish</Button>);
    const button = screen.getByRole("button", { name: "Publish" });
    button.click();
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("renders links for navigation actions", () => {
    render(<Button href="/explore">Explore</Button>);
    expect(screen.getByRole("link", { name: "Explore" }).getAttribute("href")).toBe("/explore");
  });
});
