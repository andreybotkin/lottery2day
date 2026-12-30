# 0021: Quantum models need a classical twin

**Status:** accepted

## Context

Quantum methods are an obvious candidate for a forecast. Their results are easy to misread, because a
quantum model also carries ordinary assumptions that may do all the work.

## Decision

A quantum model is tested like every other one, and also against a classical twin: the same model
without interference. It joins the forecast only if it does better than its twin.

The first candidate was a quantum walk on the ring of digits (`apps/engine/benchmarks/quantum_walk.py`).
It did well where digits repeat, and the twin did just as well:

| Thousandths of a bit per digit | Quantum | Classical |
|---|---:|---:|
| Fair lottery | −0.6 | −0.6 |
| Digits repeat | 24.5 | 24.5 |
| Two flaws at once | 26.9 | 26.9 |
| Real draws | −0.39 | −0.26 |

So it did not join.

## Consequences

- Small quantum models are simulated exactly on NumPy. Hardware would add noise and no information.
- A model of a size that cannot be simulated would need a new decision.
- The benchmark did teach something classical: a bold belief in repeating digits would help the
  experts a little in lotteries with that flaw.
