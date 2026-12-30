const MINUTE = 60_000;

/** Lets every address ask a number of times per minute, counted from its first question. */
export class Limit {
  private readonly asked = new Map<string, { times: number; until: number }>();

  constructor(private readonly perMinute: number) {}

  /** The answer for a caller who asks too often, or nothing if the request may pass. */
  refuse(request: Request): Response | undefined {
    const seconds = this.wait(request);
    if (!seconds) return undefined;
    return Response.json(
      { detail: `Too many requests. Please try again in ${seconds} seconds.` },
      { status: 429, headers: { "Retry-After": String(seconds) } },
    );
  }

  /** Counts a request. Returns how many seconds are left to wait, 0 if none. */
  wait(request: Request): number {
    const address = addressOf(request);
    const now = Date.now();
    const seen = this.asked.get(address);
    if (seen) {
      seen.times += 1;
      return seen.times > this.perMinute ? Math.max(1, Math.ceil((seen.until - now) / 1000)) : 0;
    }
    this.asked.set(address, { times: 1, until: now + MINUTE });
    // No address outlives its minute, as the privacy policy promises.
    setTimeout(() => this.asked.delete(address), MINUTE);
    return 0;
  }
}

/** The ingress writes this header itself, so a caller cannot forge it. Without an ingress all share. */
const addressOf = (request: Request) => request.headers.get("x-real-ip") ?? "unknown";
