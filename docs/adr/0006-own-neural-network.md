# 0006: Write the neural network on NumPy

**Status:** accepted. The training part is replaced by [0010](0010-artificial-lotteries.md)

## Context

We want a network of our own that keeps learning in the background on a small cluster node.

## Decision

*DigitNet* has one hidden layer, one residual layer and a softmax over ten digits for each of the
14 forecast positions. Backpropagation and AdamW are written by hand on NumPy. A test compares every
kind of gradient with finite differences.

The network learns continually: after each draw it takes a few steps on that draw and on a sample of
remembered ones. The worker regularly mutates the champion's configuration, replays the history and
promotes the challenger only if it is better by more than two standard errors.

## Consequences

- The image needs no deep-learning framework, and a full replay takes seconds on one CPU core.
- Larger architectures would justify a framework. That would be a new decision.
- Repeated comparisons on the same draws will sometimes promote a lucky network. The Hedge weights
  and the live record limit and expose this.
