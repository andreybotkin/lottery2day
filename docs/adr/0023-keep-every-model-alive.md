# 0023: Keep every model alive, at its own address

**Status:** accepted. Changes whose simulation the site shows, see [0005](0005-blind-simulation.md)

## Context

The main forecast changes: a new method is released, or a trained network replaces the champion. The
site then had two problems. Its past, "38 hits in 740 draws", still came from the first model and said
nothing about the one in use. And a model that was replaced was gone, although people may have liked it.

## Decision

- Every model that takes over becomes an **edition**: a number, a method and the exact weights of its
  network. Editions are append-only, protected by the same kind of trigger as forecasts.
- **Retired editions keep forecasting.** For every draw, each edition seals a forecast in a record of
  its own. The site publishes the one of the newest edition.
- An edition that comes out after the forecast of the site was sealed shows its own numbers for that
  draw at once. The published forecast stays, as [0004](0004-sealed-forecasts.md) demands.
- **The past belongs to an edition.** Statistics and history on the site show the blind simulation of
  the edition that made the current forecast. Forecasts published live stay, whoever made them. With
  `?edition=1` the API answers for any other edition.
- **The newest edition takes over with the next draw, by itself.** In every cycle the worker reads results
  first, then enrols the newest model, then seals the forecast. A network promoted between two draws
  makes the next forecast.
- Every edition has a permanent page, `/models/1`. The number is never used again.
- Old methods stay in the code (`forecasting/domain/methods.py`) with the network they started with. A
  test compares what they say about one draw with what they once said.

## Alternatives

- **Store only the old results.** Simple, but a favourite would fall silent on the day it is replaced.
- **Run old container images.** Exact, but every retired model would cost a scheduled job, and old
  images collect security holes.

## Consequences

- The code of the first method gives all 741 forecasts of its time again, seal for seal. This depends
  on the processor: without AVX2 about 2% of the seals differ, by one unit in the sixth decimal. So the
  test compares numbers and not seals, and the first record was moved and not computed again.
- When an edition takes over, the number of hits on the front page changes, down as well as up. The
  second edition hit the last two digits 28 times and the first one 38 times. Luck expects 37, and both
  are within its reach.
- Among many editions one always leads. Choosing the leader afterwards proves nothing, so evidence
  counts for the forecasts that the site published ([0019](0019-evidence-that-may-be-read-any-time.md)).
- A new method must bring a founding network and an entry in `RELEASED`, and leave the old ones alone.
- An edition needs about 11 seconds to replay 740 draws. The worker brings one edition up to date per
  tick, the newest first.
