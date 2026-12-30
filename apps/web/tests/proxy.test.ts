import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const PER_MINUTE = 120;
const PREFETCH = { RSC: "1", "Next-Router-Prefetch": "1" };

let proxy: (typeof import("@/proxy"))["proxy"];
const open = (path: string, headers: Record<string, string> = {}) =>
  proxy(
    new NextRequest(`http://web:3000${path}`, {
      headers: { "X-Real-Ip": "192.0.2.1", ...headers },
    }),
  );
const openMany = async (times: number, path: string, headers?: Record<string, string>) => {
  const answers = await Promise.all(Array.from({ length: times }, () => open(path, headers)));
  return answers.filter(({ status }) => status === 429).length;
};

beforeEach(async () => {
  vi.resetModules(); // Every test starts with an empty count.
  vi.stubEnv("SITE_URL", "https://lottery2day.com");
  ({ proxy } = await import("@/proxy"));
});

describe("the limit for pages", () => {
  it("stops an address that opens too many", async () => {
    expect(await openMany(PER_MINUTE, "/en/history")).toBe(0);
    expect(await openMany(5, "/th/lab")).toBe(5);
    expect((await open("/en", { "X-Real-Ip": "192.0.2.2" })).status).toBe(200);
  });

  it("does not count what the browser fetches ahead", async () => {
    expect(await openMany(PER_MINUTE * 3, "/en/history", PREFETCH)).toBe(0);
    expect((await open("/en")).status).toBe(200);
  });

  it("counts a whole page that only pretends to be fetched ahead", async () => {
    await openMany(PER_MINUTE, "/en");
    expect((await open("/en", { "Next-Router-Prefetch": "1" })).status).toBe(429);
    expect((await open("/en", { ...PREFETCH, RSC: "0" })).status).toBe(429);
    expect((await open("/en", { RSC: "1" })).status).toBe(429);
  });

  it("explains itself in the language of the page", async () => {
    await openMany(PER_MINUTE, "/en");
    const thai = await open("/th/history");
    expect(thai.headers.get("Retry-After")).toBe("60");
    expect(await thai.text()).toMatch(/lang="th"[^]*วินาที/);
    const unnamed = await open("/history", { "Accept-Language": "en-GB" });
    expect(await unnamed.text()).toMatch(/lang="en"[^]*in 60 seconds/);
  });
});

describe("an address that names no language", () => {
  it("leads to one, without the name of our container", async () => {
    const answer = await open("/draws?page=2", { "Accept-Language": "th" });
    expect(answer.status).toBe(307);
    expect(answer.headers.get("Location")).toBe("https://lottery2day.com/th/draws?page=2#auto");
  });
});
