# 0007: Respect the limits of the sources

**Status:** accepted, the pace is now set by [0025](0025-the-result-within-minutes.md)

## Context

The Government Lottery Office offers a JSON API. It answers single questions and rejects clients
that download the whole history.

## Decision

- History comes from open archives and is committed to this repository.
- The official API is asked only about the latest draw: every ten minutes on draw afternoons and
  every eight hours otherwise.
- Requests carry a user agent with our address. A refusal counts as "unavailable": we wait and use
  the next source, and never work around it.

## Consequences

The site keeps working when any single source is down. History before 2006 rests on fewer sources
and is labelled accordingly.
