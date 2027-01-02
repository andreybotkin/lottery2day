# Architecture

Lottery2Day is a modular monolith in Python (the *engine*) with a Next.js front end (the *web*
application). Both live in this repository and are deployed together.

```mermaid
flowchart LR
  browser([Browser]) --> web[Web<br/>Next.js]
  web --> api[Engine API<br/>FastAPI]
  worker[Engine worker] --> db[(PostgreSQL)]
  api --> db
  worker --> sources([GLO, Amarin TV, Khaosod,<br/>lottery.co.th, Sanook])
```

The API only answers questions, and notes [which tools assistants use](adr/0022-count-what-assistants-ask-for.md). Everything that takes time or changes the forecast happens in the
worker, so a busy site cannot delay a forecast and training cannot slow down a page.

## Bounded contexts

| Context | Responsibility | Key concepts |
|---|---|---|
| `draws` | What was drawn, and how sure we are | `Draw`, `PrizeSheet`, `Claim`, `reconcile` |
| `forecasting` | What comes next, and how good we are at it | `Expert`, `TrustPool`, `Ensemble`, `Forecast`, `Edition`, `EdgePoint` |
| `journal` | What we tried and what came of it | `Article`, `Finding` |
| `usage` | What AI assistants ask for | `AssistantRequest`, `Outcome` |

Dependencies point one way: `forecasting → draws`. The `journal` and `usage` stand alone. Inside a context,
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
  loop Every edition, the newest first
    W->>W: Replay history, update the weights
    W->>D: Insert its sealed forecast for the next draw
  end
  W->>D: Publish the forecast of the newest edition
  Note over D: A trigger rejects updates and deletes
  loop Every few hours until the next draw
    W->>W: Train a challenger network
    W->>D: Log the run, promote it if clearly better
  end
```

1. On draw afternoons the worker asks all sources [every minute](adr/0025-the-result-within-minutes.md)
   until the result is complete and confirmed.
2. A result needs two agreeing sources on the day itself. From the next day one is enough.
3. The forecast for the next draw is published once and sealed with a SHA-256 hash.
4. Training continues in the background, in [artificial lotteries](adr/0010-artificial-lotteries.md).
   A promoted network becomes a new [edition](adr/0023-keep-every-model-alive.md) and makes the next
   forecast. The editions before it keep forecasting on their own pages.

## How the consensus works

Every model states log-odds for each digit at each position. The main forecast adds them up, each
multiplied by the trust in that model. Trust starts at zero and is learned after each draw by Bayesian
logistic regression, so a model has to show that it knows something before it is heard. Two models that
know different things strengthen each other. See [ADR 0017](adr/0017-add-up-what-experts-know.md).

Inside every expert, [bold and cautious versions](adr/0011-experts-tune-themselves.md) of its idea
compete for weight (Hedge), so a worthless idea fades into chance.

The published weights are shares of the trust. What no model has earned belongs to the uniform model,
which knows nothing. When it holds most of the weight, the main forecast is telling us that history
does not help.

## Honest measurement

- The neural network never trains on real draws, and no model is chosen by its score on them.
- Every score is *prequential*: forecast first, look at the result, then learn.
- Past forecasts come from a [blind simulation](adr/0005-blind-simulation.md) and are labelled so.
  Each edition has its own, and the site shows that of the edition in service.
- Success has [one measure](adr/0019-evidence-that-may-be-read-any-time.md), which stays valid however
  often we look at it.
- Hits are always shown next to the hits that blind guessing would be expected to make.
