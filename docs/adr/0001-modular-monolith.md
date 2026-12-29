# 0001: A modular monolith with enforced boundaries

**Status:** accepted

## Context

The product has distinct areas (results, forecasting, games) but one small team and modest traffic.

## Decision

One Python package with a module per bounded context, run as two processes: API and worker. Import
Linter enforces the direction of dependencies and keeps frameworks out of the domain.

## Consequences

- One image, one database and one release to operate.
- A context can become a service later, because others use only its domain and ports.
- Processes share a schema, so migrations must stay compatible with the previous release.
