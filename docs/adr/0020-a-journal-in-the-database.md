# 0020: Keep the journal of experiments in the database

**Status:** accepted

## Context

We try many methods, and most of them fail. The site should tell about all of them, and publishing an
article should not need a release.

## Decision

- Articles are a bounded context of their own, `journal`, which knows nothing about draws or forecasts.
- An article is one TOML file: an address, a date, a finding (`better`, `no_difference`, `worse` or
  `open`) and Markdown in English and Thai. An article in only one language is refused.
- `lottery2day article file.toml` publishes it or replaces the one at the same address. There is no way
  to write over HTTP, so there is no login to protect.
- Articles in `data/journal` ship with a release. The worker adds those that are missing and leaves the
  others alone, so edits in the database survive.
- The web application renders Markdown with `react-markdown`. HTML inside it is not rendered.

## Consequences

- Every finding has to be named, also when a method did not help.
- An article that was deleted in the database but is still in `data/journal` comes back when the worker
  starts.
