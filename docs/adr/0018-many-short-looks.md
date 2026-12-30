# 0018: Teach the network with many short looks and better evidence

**Status:** accepted. Improves the course and the features of [0010](0010-artificial-lotteries.md)

## Context

We examined the network separately for each kind of flaw. It was blind to digits that move on by a
step, because no artificial lottery had that flaw, and weak at finding favourite months. More neurons
had not helped before, so the reason had to be somewhere else. There were two:

- **Evidence.** The network saw how far each digit was from chance, but had to work out for itself how
  much of that chance explains. For months it saw only the current one, a twelfth of the evidence.
- **Variety.** In 24,000 steps it met only about 800 different lotteries, again and again.

## Decision

The network stays as it is: 64 neurons, 2 blocks. What it reads and how it studies change.

- Features now include the deviation from chance multiplied by its credible share, the part of the
  spread that chance does not explain (James and Stein, 1961). For months, all twelve decide together
  whether the calendar matters.
- Some artificial lotteries have digits that move on by a step, and the network sees the evidence for
  each of the ten steps.
- A training step takes a glance at two rows of many lotteries instead of all rows of a few, and four
  draws pass before the same lottery comes back.

## What we measured

One exam of 512 new artificial lotteries. The mark is the share of the available knowledge that a
network failed to extract, so lower is better. Marks in [0010](0010-artificial-lotteries.md) come from
easier lotteries without steps and cannot be compared with these.

| What changed | Steps | Mark |
|---|---:|---:|
| Old features, all rows of 384 lotteries at a time | 24,000 | 57% |
| New features | 24,000 | 47% |
| Eight draws between two looks | 24,000 | 42% |
| The same with 128 neurons | 24,000 | 42% |
| The same with a view of the whole lottery in every block | 24,000 | 41% |
| Four draws between looks, 4 rows of 56 lotteries per step | 24,000 | 39% |
| The same, longer | 60,000 | 38% |
| The same, longer, with 128 neurons | 60,000 | 38% |
| 4 rows of 112 lotteries per step | 60,000 | 38% |
| **2 rows of 112 lotteries per step** | **60,000** | **37.5%** |

We chose among the last networks by this exam, so the mark of the winner is slightly flattering. In a
second exam that played no part in the choice it scored 38.3%, again the best of the four longest courses.

## Consequences

- Variety and evidence helped far more than size, which is why the network is still small.
- Part of the mark can never disappear: a flaw has to show itself in the draws before anyone can know
  it.
- Weights of earlier networks do not fit the new features. A stored champion of that kind is retired,
  and the shipped network founds a new line.
