# 0019: Measure success with evidence that may be read at any time

**Status:** accepted

## Context

Success means knowing more about real draws than chance does. Counting hits shows this very slowly:
if five picks for the last two digits hit 6% of the time instead of 5%, it takes about 3,000 draws,
or 130 years, to notice. A classical test is no way out either, because its p-value is only valid if
we look once, and visitors look all the time.

## Decision

The measure is the logarithm of the likelihood ratio between the main forecast and chance, added up
over every digit of every draw. It is an *e-process*: in a fair lottery it cannot be expected to grow,
and by Ville's inequality it ever reaches log2(20), about 4.3 bits, at most once in twenty tries. So
it may be read after every draw (Ramdas et al., *Game-theoretic statistics and safe anytime-valid
inference*, 2023).

The lab shows it with chance at zero and the line of proof above. Live forecasts and the blind
simulation are kept apart, and only live ones count.

## Consequences

- We say that a model beats chance if the live forecasts cross the line, and not before.
- New methods are chosen in artificial lotteries, never by this number. Choosing by it would raise the
  number and not the probability of a hit.
- Two winning numbers of one prize never coincide in a draw. The measure treats them as independent,
  which changes it by far less than its noise.
