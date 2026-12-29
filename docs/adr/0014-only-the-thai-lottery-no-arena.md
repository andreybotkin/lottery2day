# 0014: Cover one lottery and drop the arena

**Status:** accepted. The age is asked again since
[0015](0015-visitors-data-stays-in-the-browser.md). Replaces the arena parts of [0012](0012-arena-profiles-are-personal-data.md)
and [0013](0013-no-gambling-habits.md)

## Context

The site had an arena, where visitors competed with the models for points, and a list of twenty
lotteries from other countries that might follow. The arena was the only place that stored data about
people and the only one that looked like a competition around a lottery. The list promised work that
nobody had started.

## Decision

- The arena is removed with its API, its code and its two tables. Migration 0003 deletes all profiles.
- The catalogue of lotteries is removed. The site covers the Thai government lottery and nothing else.
- Oracles stay. They answer a question and store nothing.

## Consequences

- The site has no accounts, points or standings, and the database holds nothing about visitors.
- Links to `/arena` and `/world` answer 404.
- Asking for the age of 20 went with the arena. The notice, the terms and the limit in the birthday
  oracle remain.
- Another lottery would need this decision to be made again, with its own sources and rules.
