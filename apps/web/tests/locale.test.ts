import { describe, expect, it } from "vitest";
import { chooseLocale } from "@/features/locale/choose";
import { originOf } from "@/features/locale/country";
import networks from "@/features/locale/thai-networks.json";

const thaiAddress = networks.ipv4[0]!.split("/")[0]!;
const thaiAddress6 = networks.ipv6[0]!.replace(/::\/\d+$/, "::1");

describe("origin of a visitor", () => {
  it("recognises addresses in Thailand and elsewhere", () => {
    expect(originOf(thaiAddress)).toBe("thailand");
    expect(originOf(thaiAddress6)).toBe("thailand");
    expect(originOf("8.8.8.8")).toBe("elsewhere");
    expect(originOf("2001:4860:4860::8888")).toBe("elsewhere");
  });

  it("trusts only the address that our own ingress added", () => {
    expect(originOf(`${thaiAddress}, 8.8.8.8`)).toBe("elsewhere");
  });

  it("does not guess from a hidden address", () => {
    expect(originOf("10.0.0.1")).toBe("unknown");
    expect(originOf(null)).toBe("unknown");
    expect(originOf("nonsense")).toBe("unknown");
  });
});

describe("language of an address that names none", () => {
  it("is English, and Thai for visitors from Thailand", () => {
    expect(chooseLocale(undefined, "elsewhere")).toEqual(["en", true]);
    expect(chooseLocale(undefined, "thailand")).toEqual(["th", true]);
  });

  it("follows the visitor's own choice first", () => {
    expect(chooseLocale("en", "thailand")).toEqual(["en", true]);
  });

  it("stays open for the browser when the address is hidden", () => {
    expect(chooseLocale(undefined, "unknown")).toEqual(["en", false]);
    expect(chooseLocale("xx", "unknown")).toEqual(["en", false]);
  });
});
