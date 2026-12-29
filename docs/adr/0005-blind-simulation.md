# 0005: Fill the past with a blind simulation

**Status:** accepted

## Context

A new site has no track record. Visitors should still see how the models behave.

## Decision

The first start replays all draws in order. For each one, the engine makes the forecast it would
have published with only the draws before it. The first 24 draws are used for learning only. These
forecasts are stored with the origin `simulated` and are never mixed with `live` ones in totals.

The simulation uses the founding configuration of the network, not a later champion: champions are
selected on recent draws, so using one would leak the future into the past.

## Limits

The models and their default settings were designed in 2026 by people who could see the history. The
simulation shows how the method behaves. Only live forecasts can show whether it predicts.
