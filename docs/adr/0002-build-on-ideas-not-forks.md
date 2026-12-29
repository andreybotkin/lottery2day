# 0002: Build on ideas from existing projects, do not fork one

**Status:** accepted

## Context

We reviewed open-source projects before writing code.

| Project | Licence | What it offers | Why not a base |
|---|---|---|---|
| [skill-ssq-predictor](https://github.com/xiaciyiding24/skill-ssq-predictor) | MIT | Weighted ensemble that adjusts itself | One large script for a 6-of-33 game |
| [p4lottery](https://github.com/OAL-Logic/p4lottery) | MIT | Many strategies, candid evidence | Command-line tool, very broad |
| [lottery-backtest](https://github.com/alf1ei/lottery-backtest) | MIT | Walk-forward test against random tickets | Chinese lotteries, no service |
| [thai-lotto-api](https://github.com/rayriffy/thai-lotto-api) | MIT | Current Thai results | Scraper only |
| [thai-lotto-archive](https://github.com/vicha-w/thai-lotto-archive) | none stated | Results since 2006 | Data only |
| [tarot-json](https://github.com/equokka/tarot-json) | MIT | Scans of the 1909 tarot deck | Assets only |

Pool lotteries ("6 of 49") and digit lotteries such as the Thai one need different models.

## Decision

Write the engine ourselves. Take over three ideas: weighted ensembles, walk-forward evaluation and
random play as the reference. Use the archives as sources of facts, with credit.

## Consequences

More code of our own, but a domain model that fits the Thai lottery and can be tested.
