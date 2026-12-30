# 0017: Add up what the experts know

**Status:** accepted. Replaces [0003](0003-hedge-consensus.md) for the main forecast

## Context

The main forecast was a weighted average of the experts, with separate weights for each prize. That
has two flaws:

- An average can never know more than its members. If one expert sees a worn ball and another sees
  that digits repeat, the average waters down both.
- What an expert proved with one prize did not count for the others.

## Decision

Experts state log-odds, and the main forecast adds them up, each multiplied by the *trust* in that
expert. Trust is learned by Bayesian logistic regression, one Newton step per draw:

- It starts at zero, which is a forecast of pure chance, and has to be earned.
- It has a part that all prizes share and a smaller part for each prize.
- It never drops below zero. An expert who is wrong is ignored, not contradicted.

The published weights are shares of the trust. Trust that nobody has earned belongs to *blind luck*.

Hedge stays inside every expert ([0011](0011-experts-tune-themselves.md)), where it chooses between
versions of one idea. Those rule each other out, so there an average is right.

## Consequences

- The main forecast can be better than its best expert. In our tests with hidden patterns it is
  better than the old one in every scenario, most of all when a lottery has two flaws at once.
- The guarantee of Hedge, to stay close to the best expert whatever happens, is gone. The cautious
  start and the comparison with a fair lottery in `benchmarks/planted_patterns.py` take its place.
- The two constants for caution were chosen on artificial lotteries, never on real draws.
- Published forecasts keep the weights of their time. In charts, the share of blind luck rises with
  the first forecast made this way.
