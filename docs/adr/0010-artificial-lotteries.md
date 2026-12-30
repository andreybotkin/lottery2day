# 0010: Teach the network in artificial lotteries

**Status:** accepted. Replaces the training part of [0006](0006-own-neural-network.md). The
course and the features are improved by [0018](0018-many-short-looks.md)

## Context

The first network learned from the real history, 764 draws of what looks like a fair game. It could
only memorise noise, and it did slightly worse than chance. Choosing between networks on the same
draws would also have spoiled the only honest test we have.

## Decision

- *DigitNet* studies in artificial lotteries whose true probabilities we know. Half of them are fair.
  The others have worn balls, replaced machines, digits that repeat or wait, or favourite months.
- It is graded against the true probabilities. The best answer it can give is the one a Bayesian
  statistician would give who knows how such flaws are distributed. This approach is known as a
  prior-fitted network (Müller et al., *Transformers Can Do Bayesian Inference*, 2022).
- One small set of weights scores every digit at every position. The network sees evidence, such as
  "drawn 2.1 standard deviations too often", and never the name of the digit.
- It also sees the 165 numbers per draw of the second to fifth prize. They would show a worn machine
  much sooner than the main prizes.
- The engine ships with a trained network (`make network` rebuilds it). In the background a copy of
  the champion takes further lessons. It is promoted if it does better by more than two standard
  errors in a new exam.
- Real draws are used for forecasting and for reporting the score, never for training or choosing.

## What we measured

An exam consists of 512 new artificial lotteries. The mark is the share of the available knowledge
that a network failed to extract, so lower is better.

| Network | Weights | Training | Mark |
|---|---:|---|---:|
| 64 neurons, 2 blocks | 20,224 | 24,000 steps | 45% |
| **64 neurons, 2 blocks** | **20,224** | **54,000 steps** | **41%** |
| 96 neurons, 2 blocks | 42,624 | 24,000 steps, larger batches | 42% |
| 128 neurons, 3 blocks | 106,112 | 38,000 steps | 47% |
| 192 neurons, 4 blocks | 306,816 | 16,000 steps | 47% |

More practice helped and more neurons did not, so the engine ships with the small network.

## Consequences

- The blind simulation is blind for the network too, however much it is trained.
- The network can only recognise kinds of flaws that we thought of.
- If the real lottery is fair, a better network does not hit more often. It is only less often fooled.
