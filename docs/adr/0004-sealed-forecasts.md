# 0004: Forecasts are sealed and append-only

**Status:** accepted. One exception was made before the first draw: [0009](0009-start-over-once.md)

## Context

A forecast that can be edited after publication proves nothing.

## Decision

- There is one forecast per draw. It is published after the previous draw is confirmed and stays
  the same until the next result.
- It contains the picks of the main forecast and of every supporting model.
- A database trigger rejects updates, deletes and truncation.
- A SHA-256 seal of the canonical JSON is public. Anyone can recompute it from the API:

  ```bash
  curl -s https://lottery2day.com/api/v1/forecasts/current | python3 -c '
  import hashlib, json, sys
  forecast = json.load(sys.stdin)
  fields = ("target_date", "based_on", "picks", "weights", "consensus")
  body = {field: forecast[field] for field in fields}
  text = json.dumps(body, sort_keys=True, separators=(",", ":"))
  print(hashlib.sha256(text.encode()).hexdigest() == forecast["seal"])'
  ```

- Results are never written into a forecast. Hits are computed by comparing it with the draw.

## Consequences

- A mistake in a published forecast stays visible.
- Better models only matter from the next draw on.
- Corrected results are reflected everywhere without touching forecasts.
