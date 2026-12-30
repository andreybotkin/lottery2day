# 0022: Count what assistants ask for, not who asks

**Status:** accepted. Adds to [0015](0015-visitors-data-stays-in-the-browser.md) and
[0016](0016-found-by-search-and-assistants.md)

## Context

AI assistants reach us through `/mcp`, where no analytics runs, and we keep no access log. So we
cannot tell which tools are used, in which languages, or where assistants get an error.

## Decision

- Every request to `/mcp` that wants an answer becomes a row in the table `assistant_requests`: time,
  method, tool, arguments, outcome, duration and the name of the program.
- **No IP address, no full User-Agent and no free text.** Only the arguments that our tools have are
  noted, and only when they look like a code, a date or a number. Of the User-Agent we keep the name of
  the program.
- The web application reads the exchange and reports it to the engine after the answer is on its way.
  If that fails, an error is logged, the row is lost and the assistant notices nothing.
- The engine takes the report at `/internal/assistant-requests`. The web application forwards only
  `GET /api`, and the network policy lets only the web application in, so the address is not public.
- There is no page for the numbers. We read them with SQL.

## Consequences

- We count requests, not people. Two requests of one person cannot be linked.
- Many assistants give their name only on `initialize`. For their other requests `client` is empty and
  `agent` has to do.
- Our own smoke test is counted too, with `smoke-test` as its `agent`.
- Rows are never deleted. If the table grows too large, we add a limit.
- The privacy policy names this log.
