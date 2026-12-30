# Lottery2Day

[![CI](https://github.com/andreybotkin/lottery2day/actions/workflows/ci.yaml/badge.svg)](https://github.com/andreybotkin/lottery2day/actions/workflows/ci.yaml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

One sealed forecast for every draw of the Thai government lottery, and an honest record of how
often it was right. **[lottery2day.com](https://lottery2day.com)**

> [!IMPORTANT]
> **This is a game, not a recommendation to buy lottery tickets.** We accept no responsibility for
> any consequences of using it. The project is in no way connected with the lottery or with the
> organisation that runs it, the Government Lottery Office of Thailand. It is non-commercial and open
> source, without advertising or paid features, and meant for people aged 20 and over.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/phone-dark.webp">
  <img alt="Three phone screens: the forecast printed like an engraving, the rings of hits and misses, and a tarot reading" src="docs/images/phone-light.webp">
</picture>

## What it does

- **Forecasts.** Seven models, one of them a neural network written from scratch, judge every
  digit. The main forecast adds up what they know and trusts those that proved useful. The result is published once, sealed with SHA-256 and
  protected from changes by the database.
- **Shows hits and misses.** Every draw since 1996 is a mark on a ring. Switch between the main
  forecast and the models behind it, or replay thirty years in fourteen seconds.
- **Checks its facts.** 764 draws since 1995, compared between independent sources.
- **Learns in the background.** Every few hours a copy of the network takes a lesson in artificial
  lotteries whose true odds are known. It replaces the champion only if it does clearly better in a
  new exam. Real draws are never used for training.
- **Keeps score in public.** One measure says how much better than chance the live forecasts are, and
  where proof would begin. It stays valid however often you look.
- **Keeps every model.** Each version of the forecast has a [permanent page](https://lottery2day.com/en/models)
  with its record since 1996, and goes on forecasting after a better one has replaced it.
- **Tells what failed.** A blog about every method we tried, from neural networks to quantum walks.
- **Plays.** Lucky number, birthday, tarot, dice, Siam Si and dreams each lead to a number.
- **Talks to AI assistants.** Add `https://lottery2day.com/mcp` as a connector and ask about results,
  forecasts and statistics, or have it draw tarot cards, a Siam Si stick or dice for a number. It
  also reads cards and sticks just for the fun of it, in nine languages. It needs no key.
- **Keeps nothing about visitors.** No accounts, no points, and nothing about you in the database.
- **Speaks** English and Thai, and is designed for a phone first.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/history-dark.webp">
  <img alt="Rings of draws, one per year, with hits highlighted, next to the running score" src="docs/images/history-light.webp">
</picture>

## Does it work?

As software, yes. As a way to win, no. In a blind simulation of 740 draws, version 1 of the main
forecast hit the last two digits 38 times and version 2 hit them 28 times; blind guessing would be
expected to hit them 37 times. No model beats chance reliably, and the site says so next to every
score. What the project does show is how to measure a forecast fairly: forecast first, look at the
result, then learn, and always compare with chance.

What can be improved is how rarely a model is fooled by a fair lottery and how quickly it would
notice an unfair one. We test that by hiding known patterns in invented histories:

| Advantage over chance, in thousandths of a bit per digit | Main forecast: before | now | Neural network: before | now |
|---|---:|---:|---:|---:|
| Fair lottery (0 is right) | 0.0 | 0.0 | 0.0 | 0.0 |
| Every machine is slightly worn | 5.9 | 6.6 | 5.6 | 6.3 |
| The machine of the first prize is worn | 9.9 | 10.4 | 9.5 | 10.3 |
| One heavy ball per position | 21.0 | 21.8 | 19.4 | 22.0 |
| Digits have streaks | 19.1 | 20.9 | 18.1 | 21.3 |
| Digits tend to repeat | 19.2 | 24.4 | 20.1 | 22.2 |
| Digits tend to move up by one | 17.1 | 24.6 | 0.1 | 22.0 |
| Absent digits tend to return | 17.9 | 19.3 | 17.1 | 18.7 |
| Months have favourite digits | 42.6 | 46.1 | 35.1 | 43.4 |
| Two flaws at once | 28.3 | 37.0 | 13.3 | 30.7 |
| A machine is replaced | 15.0 | 15.2 | 9.9 | 13.9 |

"Before" is the version that made the blind simulation and the first live forecast: a weighted average
of the experts and a network with a shorter course. Each pattern was hidden in four invented
histories, the same ones for both versions. `apps/engine/benchmarks/planted_patterns.py` repeats the
test. On real draws both versions are level with chance.

What we tried, failures included, is told in the [blog](https://lottery2day.com/en/blog) and decided in
the [ADRs](docs/adr/README.md). The latest failure: a
[quantum walk](docs/adr/0021-quantum-models-need-a-classical-twin.md) that did no better than its
classical twin.

## How it is built

```mermaid
flowchart LR
  browser([Browser]) --> web[Web<br/>Next.js 16, React 19]
  web --> api[Engine API<br/>FastAPI]
  api --> db[(PostgreSQL)]
  worker[Engine worker<br/>NumPy] --> db
  sources([Three result sources]) --> worker
```

The engine is a modular monolith in Python 3.14 with three bounded contexts: `draws`,
`forecasting` and `journal`. Import Linter keeps the domain free of frameworks and the dependencies pointing one
way. The TypeScript types of the web application are generated from the API schema. The oracles run
in the browser, so birthdays, dreams and lucky numbers never reach a server.

| Read | To learn |
|---|---|
| [Architecture](docs/architecture.md) | how the parts work together |
| [Decisions](docs/adr/README.md) | why it is built this way |
| [Dataset](data/thai-glo/README.md) | where the draws come from and how sure we are of them |
| [Deployment](deploy/README.md) | how it runs on Kubernetes |

## Run it

With Docker:

```bash
make up      # http://localhost:3000
```

For development you need [uv](https://docs.astral.sh/uv/), Node.js 24 and pnpm:

```bash
make install
make check   # everything that CI checks
```

## Take part

Work is organised in [epics](https://github.com/andreybotkin/lottery2day/issues?q=label%3Aepic) with
small tasks inside. Start with [CONTRIBUTING.md](CONTRIBUTING.md), and report vulnerabilities as
described in [SECURITY.md](SECURITY.md).

## Credits

- Tarot cards by Pamela Colman Smith, 1909, through
  [tarot-json](https://github.com/metabismuth/tarot-json).
- Typefaces: [Chonburi](https://fonts.google.com/specimen/Chonburi) by Cadson Demak and
  [IBM Plex](https://www.ibm.com/plex/), both under the SIL Open Font License.

The code is available under the [MIT License](LICENSE). Notices for what comes from others are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
