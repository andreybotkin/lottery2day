import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Limit } from "@/shared/api/limit";

const from = (address?: string) =>
  new Request("https://lottery2day.com/mcp", { headers: address ? { "X-Real-Ip": address } : {} });
const passed = (limit: Limit, times: number, address?: string) =>
  Array.from({ length: times }, () => limit.refuse(from(address))).filter((it) => !it).length;

describe("the limit for machines", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("lets an address ask so many times a minute", () => {
    const limit = new Limit(3);
    expect(passed(limit, 10, "192.0.2.1")).toBe(3);
    vi.advanceTimersByTime(60_000);
    expect(passed(limit, 10, "192.0.2.1")).toBe(3);
  });

  it("is not fooled by pauses", () => {
    const limit = new Limit(3);
    let total = 0;
    for (let second = 0; second < 60; second += 5) {
      total += passed(limit, 3, "192.0.2.1");
      vi.advanceTimersByTime(5_000);
    }
    expect(total).toBe(3);
  });

  it("does not make others pay for one greedy address", () => {
    const limit = new Limit(3);
    passed(limit, 100, "192.0.2.1");
    expect(passed(limit, 3, "192.0.2.2")).toBe(3);
  });

  it("counts requests without an address together", () => {
    expect(passed(new Limit(3), 10)).toBe(3);
  });

  it("says when to come back", async () => {
    const limit = new Limit(1);
    limit.refuse(from("192.0.2.1"));
    vi.advanceTimersByTime(18_000);
    const refusal = limit.refuse(from("192.0.2.1"));
    expect(refusal?.status).toBe(429);
    expect(refusal?.headers.get("Retry-After")).toBe("42");
    expect(await refusal?.json()).toEqual({
      detail: "Too many requests. Please try again in 42 seconds.",
    });
  });

  it("forgets every address after a minute", () => {
    const limit = new Limit(3);
    passed(limit, 5, "192.0.2.1");
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(60_000);
    expect(vi.getTimerCount()).toBe(0);
    expect(limit["asked"].size).toBe(0);
  });
});
