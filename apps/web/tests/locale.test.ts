import { describe, expect, it } from "vitest";
import { preferredLocale } from "@/features/locale/choose";

describe("language of an address that names none", () => {
  it("follows the settings of the browser", () => {
    expect(preferredLocale("th-TH,th;q=0.9,en;q=0.8")).toBe("th");
    expect(preferredLocale("en-US,en;q=0.9,th;q=0.8")).toBe("en");
    expect(preferredLocale("en;q=0.5, TH;q=0.7")).toBe("th");
  });

  it("skips languages that the site does not speak", () => {
    expect(preferredLocale("de-DE,de;q=0.9,th;q=0.5,en;q=0.3")).toBe("th");
  });

  it("is English without a usable wish", () => {
    expect(preferredLocale(null)).toBe("en");
    expect(preferredLocale("de,fr;q=0.8")).toBe("en");
    expect(preferredLocale("th;q=0, *")).toBe("en");
    expect(preferredLocale(";;q=,")).toBe("en");
  });
});
