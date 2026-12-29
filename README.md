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

- **Forecasts.** Seven models, one of them a neural network written from scratch, vote on every
  digit. Their weights change after each draw. The result is published once, sealed with SHA-256 and
  protected from changes by the database.
- **Shows hits and misses.** Every draw since 1996 is a mark on a ring. Switch between the main
  forecast and the models behind it, or replay thirty years in fourteen seconds.
- **Checks its facts.** 764 draws since 1995, compared between independent sources.
- **Learns in the background.** Every few hours a copy of the network takes a lesson in artificial
  lotteries whose true odds are known. It replaces the champion only if it does clearly better in a
  new exam. Real draws are never used for training.
- **Plays.** Lucky number, birthday, tarot, dice, Siam Si and dreams each lead to a number. In the
  arena people and models compete by the same rules, for points that are worth no money.
- **Keeps little.** No sign-up. Arena profiles have random names, are deleted with one button and
  expire a year after the last number.
- **Speaks** English and Thai, and is designed for a phone first.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/history-dark.webp">
  <img alt="Rings of draws, one per year, with hits highlighted, next to the running score" src="docs/images/history-light.webp">
</picture>

## Does it work?

As software, yes. As a way to win, no. In a blind simulation of 740 draws the main forecast hit the
last two digits 38 times, and blind guessing would be expected to hit them 37 times. No model beats
chance reliably, and the site says so next to every score. What the project does show is how to
measure a forecast fairly: forecast first, look at the result, then learn, and always compare with
chance.

What can be improved is how rarely a model is fooled by a fair lottery and how quickly it would
notice an unfair one. We test that by hiding known patterns in invented histories:

| Advantage of the main forecast over chance, in thousandths of a bit per digit | First version | Now |
|---|---:|---:|
| Fair lottery (0 is right) | −0.7 | 0.1 |
| The last ten years of real draws | −1.2 | 0.0 |
| Digits tend to repeat | 3.9 | 19.9 |
| Digits tend to move up by one | 1.9 | 13.4 |
| Absent digits tend to return | 6.2 | 16.0 |
| Every machine is slightly worn | 1.7 | 4.0 |
| One heavy ball per position | 21.9 | 21.7 |

Each pattern was hidden in four invented histories, the same ones for both versions.
`apps/engine/benchmarks/planted_patterns.py` repeats this with other histories, so its numbers differ
a little.

## How it is built

```mermaid
flowchart LR
  browser([Browser]) --> web[Web<br/>Next.js 16, React 19]
  web --> api[Engine API<br/>FastAPI]
  api --> db[(PostgreSQL)]
  worker[Engine worker<br/>NumPy] --> db
  sources([Three result sources]) --> worker
```

The engine is a modular monolith in Python 3.14 with five bounded contexts: `draws`, `forecasting`,
`oracles`, `arena` and `catalog`. Import Linter keeps the domain free of frameworks and the
dependencies pointing one way. The TypeScript types of the web application are generated from the
API schema.

| Read | To learn |
|---|---|
| [Architecture](docs/architecture.md) | how the parts work together |
| [Decisions](docs/adr/README.md) | why it is built this way |
| [Dataset](data/thai-glo/README.md) | where the draws come from and how sure we are of them |
| [Adding a lottery](docs/adding-a-lottery.md) | how to bring in one of the next twenty |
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
- Thai networks from the public statistics of [APNIC](https://www.apnic.net/).

The code is available under the [MIT License](LICENSE). Notices for what comes from others are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
