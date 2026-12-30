# 0024: A small allowance for every address

**Status:** accepted. Adds to [0015](0015-visitors-data-stays-in-the-browser.md)

## Context

`/mcp` and `/api` need no key, and nothing limited how often they were called. One faulty script could
keep the engine busy for everybody. Pages read from the same engine and cost the server even more.

We measured on a local build in December 2026, with a copy of the real data:

| Request | Processor time |
|---|---:|
| A whole page | 10 to 43 ms |
| A click on a link | 8 to 19 ms |
| Fetching ahead for one link | 1 to 3 ms |

A browser fetches ahead for the links that it shows. In a tour of ten pages each page caused 13 to 25
requests, and all but one of them were of this cheap kind.

## Decision

- Every IP address may send **30 requests per minute** to `/mcp` and as many to `/api`. Whoever sends
  more gets `429 Too Many Requests` with a `Retry-After` header. The engine does not see the request.
- The web application counts, in memory (`apps/web/src/shared/api/limit.ts`). A timer deletes an
  address one minute after its first request. It is never written to a log or the database.
- The address comes from `X-Real-Ip`. The ingress writes this header itself, so nobody can forge it,
  and the network policy lets nobody around the ingress.
- **Pages**: 120 per minute for every address, counted in `src/proxy.ts`. A click counts as a page.
  What the browser fetches ahead does not count, and neither do files. Whoever opens more sees a short
  explanation in the language of the page.
- To tell the two apart, `proxy.ts` has to see the headers that Next.js normally hides from it
  (`skipProxyUrlNormalize`). A caller who forges them gets the cheap answer or is counted.

## Alternatives

- **The rate limit of Traefik.** It needs no code, but it forgets an address after two to three quiet
  seconds. With pauses of three seconds, 240 requests got through in 21 seconds where 51 were allowed
  (Traefik 3.8.3, 60 per minute, burst of 30).
- **A shared counter in Redis or PostgreSQL.** Exact across pods, but one more thing to run, or a
  write to the database for every request that we want to keep away from it.
- **Keys for assistants.** Then nobody could simply connect.

## Consequences

- Each of the two web pods counts for itself, so an address gets up to twice the number: 60 requests
  and 240 pages per minute.
- The limits stop one greedy address. They do not stop an attack from thousands of addresses.
- A crawler that opens more than two pages per second is slowed down.
- People behind one address share its allowance: customers of a mobile operator, or users of an
  assistant that calls from the servers of its maker. If they meet the limit, raise it.
- The history and the number check use `/api` too. Beyond the limit they ask the visitor to try again.
- Refused requests are missing in the log of [0022](0022-count-what-assistants-ask-for.md).
- The load balancer must keep passing on real addresses (`externalTrafficPolicy: Local`). If it stops,
  all visitors share a few addresses of the cluster, and one allowance for each of these.
