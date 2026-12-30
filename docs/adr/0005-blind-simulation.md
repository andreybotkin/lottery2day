# 0005: Fill the past with a blind simulation

**Status:** accepted. Every edition of the main forecast now has a simulation of its own: [0023](0023-keep-every-model-alive.md)

## Context

A new site has no track record. Visitors should still see how the models behave.

## Decision

The first start replays all draws in order. For each one, the engine makes the forecast it would
have published with only the draws before it. The first 24 draws are used for learning only. These
forecasts are stored with the origin `simulated` and are never mixed with `live` ones in totals.

The network never trains on real draws ([0010](0010-artificial-lotteries.md)), so its weights carry no
knowledge of the draws being simulated.

## Limits

The models and their default settings were designed in 2026 by people who could see the history. The
simulation shows how the method behaves. Only live forecasts can show whether it predicts.
