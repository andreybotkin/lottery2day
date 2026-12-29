# Architecture

Lottery2Day is a modular monolith in Python (the *engine*) with a Next.js front end (the *web*
application). Both live in this repository and are deployed together.

```mermaid
flowchart LR
  browser([Browser]) --> web[Web<br/>Next.js]
  web --> api[Engine API<br/>FastAPI]
  worker[Engine worker] --> db[(PostgreSQL)]
  api --> db
  worker --> sources([GLO, lottery.co.th,<br/>Sanook])
```

The API only answers questions. Everything that takes time or changes the forecast happens in the
worker, so a busy site cannot delay a forecast and training cannot slow down a page.

## Bounded contexts

| Context | Responsibility | Key concepts |
|---|---|---|
| `draws` | What was drawn, and how sure we are | `Draw`, `PrizeSheet`, `Claim`, `reconcile` |
| `forecasting` | What comes next, and how good we are at it | `Expert`, `HedgePool`, `Ensemble`, `Forecast` |

Dependencies point one way: `forecasting → draws`. Inside a context,
`domain` holds the rules and knows no framework, `application` holds the use cases and knows only
ports, and `infrastructure` holds the adapters. `entrypoints/container.py` is the only place that
connects them. Import Linter checks all of this on every change.

The playful part has no server side. The oracles and the number check are pure functions in the web
application (`src/features/oracles/domain`, `src/features/draws/wins.ts`). They run in the browser on
public data, so what a visitor types [never leaves the device](adr/0015-visitors-data-stays-in-the-browser.md).

## Life of a forecast

```mermaid
sequenceDiagram
  participant S as Sources
  participant W as Worker
  participant D as Database
  S->>W: Result of the draw
  W->>W: Cross-check between sources
  W->>D: Store the draw with its evidence
  W->>W: Replay history, update the weights
  W->>D: Insert the sealed forecast for the next draw
  Note over D: A trigger rejects updates and deletes
  loop Every few hours until the next draw
    W->>W: Train a challenger network
    W->>D: Log the run, promote it if clearly better
  end
```

1. On draw afternoons the worker asks the sources every ten minutes.
2. A result needs two agreeing sources on the day itself. From the next day one is enough.
3. The forecast for the next draw is published once and sealed with a SHA-256 hash.
4. Training continues in the background, in [artificial lotteries](adr/0010-artificial-lotteries.md).
   A promoted network takes part from the next forecast on.

## How the consensus works

Every model gives a probability to each digit at each position. The main forecast is their weighted
average. After each draw a model's weight is multiplied by `exp(-loss)`, where the loss is the
surprise (negative log-likelihood) at the real result. One percent of the weight is then shared out
evenly, so no model is written off forever. See [ADR 0003](adr/0003-hedge-consensus.md).

Inside every expert the same rule mixes [bold and cautious versions](adr/0011-experts-tune-themselves.md)
of its idea, so a worthless idea fades into chance.

The uniform model, which knows nothing, is a full member of the pool. When it holds most of the
weight, the consensus is telling us that history does not help.

## Honest measurement

- The neural network never trains on real draws, and no model is chosen by its score on them.
- Every score is *prequential*: forecast first, look at the result, then learn.
- Past forecasts come from a [blind simulation](adr/0005-blind-simulation.md) and are labelled so.
- Hits are always shown next to the hits that blind guessing would be expected to make.
