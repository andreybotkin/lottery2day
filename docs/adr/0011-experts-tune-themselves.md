# 0011: Let every expert choose its own confidence

**Status:** accepted. Extends [0003](0003-hedge-consensus.md)

## Context

Each expert had fixed parameters, such as a half-life of 24 draws. They were guesses. In a fair
lottery all of them were too confident and lost to chance. Tuning them on the real history would
have used knowledge of the future.

## Decision

Every expert holds its idea in several versions, from bold to very cautious, and mixes them with the
same Hedge rule that mixes the experts. The weights of the versions use only past draws.

- *Frequency* also decides how much the second to fifth prize count as evidence.
- *Hot* chooses how quickly it forgets.
- *Markov* learns both a table of transitions and the step between two digits, for all positions
  together.
- *Calendar* compares months, seasons and halves of the month.

## Consequences

- Nobody has to guess how strongly to believe in an idea. What remains by hand is the range of
  versions.
- A worthless idea fades into chance instead of doing harm.
- We test methods with planted patterns (`apps/engine/benchmarks/planted_patterns.py`), because the
  real history cannot show which method is better at finding a flaw that is not there.
