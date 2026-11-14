import { describe, expect, it } from "vitest";

import { cn } from "@/lib/utils";

describe("cn", () => {
  it("keeps custom fluid font sizes alongside text colours", () => {
    // Regression: tailwind-merge used to classify `text-h1`/`text-h2` as
    // a text colour and drop it when `text-foreground` followed, which
    // silently shrank every heading composed through cn() to 16px.
    expect(cn("font-display text-h1 text-foreground")).toContain("text-h1");
    expect(cn("max-w-3xl text-h2 text-foreground")).toContain("text-h2");
    expect(cn("text-display text-white")).toContain("text-display");
    expect(cn("text-title text-muted")).toContain("text-title");
  });

  it("still resolves conflicting sizes in favour of the last one", () => {
    expect(cn("text-h1", "text-sm")).toBe("text-sm");
  });

  it("still resolves conflicting colours in favour of the last one", () => {
    expect(cn("text-muted", "text-foreground")).toBe("text-foreground");
  });
});
