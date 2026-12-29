# Contributing

Thank you for helping. Small, focused changes are the easiest to review.

1. Pick an issue, or open one to discuss an idea. Work is organised in
   [epics](https://github.com/andreybotkin/lottery2day/issues?q=label%3Aepic) with tasks as sub-issues.
2. Create a branch and make the change together with its tests.
3. Run `make check`. It runs everything that CI runs.
4. Open a pull request that says what changed and why, and link the issue.

## Conventions

- Code, comments, commits and issues are in English. Interface texts live in `apps/web/messages`.
- Design for a phone first: check 360 pixels before the desktop.
- Domain code depends on no framework. If Import Linter complains, move the code, not the rule.
- Comments explain why. Names explain what.
- Commit subjects use the imperative mood: "Add the dream book oracle".
- Decisions that are hard to reverse get an [ADR](docs/adr/README.md).

## What we will not merge

- Claims that a model can beat the lottery, or numbers shown without the matching chance level.
- Sales of tickets, links to betting sites, or anything aimed at people who are too young to play.
- Points, streaks or anything else that rewards playing often, and anything with a value in money.
- Ways around the access limits of a source.
