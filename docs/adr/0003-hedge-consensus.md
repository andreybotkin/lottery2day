# 0003: Combine models with fixed-share Hedge

**Status:** accepted

## Context

The consensus should listen more to models that did well, adapt while running and never depend on
knowledge of the future.

## Decision

Each prize has its own pool of weights, updated after every draw with fixed-share Hedge
(Herbster and Warmuth, *Tracking the Best Expert*, 1998), a learning rate of 1 and a share of 1%.
Losses are negative log-likelihoods. The uniform model is always in the pool.

## Consequences

- There is nothing to tune on past data.
- The consensus can only be slightly worse than its best member over time. With the uniform model
  among the members, it stays close to chance even if every other model is wrong.
