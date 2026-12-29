# 0009: Replace the first forecasts once

**Status:** accepted, 29 December 2026. An exception to [0004](0004-sealed-forecasts.md)

## Context

The site went live with simple models to prove the platform. A few days later every forecasting
method was rewritten. By then the site had published one live forecast, for 2 January 2027, and no
draw had taken place. Keeping the old simulation would have compared the new models with the record
of different ones.

## Decision

Migration `0002` starts the record again, once:

- The first forecasts move to the table `retired_forecasts`. They keep their seals and are protected
  by the same kind of trigger.
- The blind simulation and the forecast for 2 January 2027 are computed and published again.
- The models withdraw their tickets for that draw and enter new ones. Tickets of people stay.

This was possible only because no result was known. From the draw of 2 January 2027 on, ADR 0004
applies without exceptions.

## Consequences

- Anyone who saved the first seal will find that it no longer matches the current forecast. The seal
  of the retired forecast begins with `c68dc0529975`.
