# 0013: Do not train gambling habits

**Status:** the arena is gone, see [0014](0014-only-the-thai-lottery-no-arena.md). The rules for words
and against habits still apply

## Context

The arena rewarded entering often: points for every entry, a badge for five numbers in one draw,
badges for three and twelve draws in a row. Games use such streaks because they work, and gambling
harms people through the same habit. Our words blurred the line too: guesses were called tickets, and
model weights were shown as the likelihood of a digit.

## Decision

- Only results count. There are no points for taking part, no streaks and no rewards for quantity.
  Of several numbers for one draw only the best counts, in levels and in the standings.
- Points are worth no money and cannot be bought, sold, transferred or exchanged. There are no prizes.
- A number in the arena is an *entry*, never a ticket. "Ticket" means only the real thing.
- What a model publishes about a digit is a *weight*, shown without a percent sign and next to the
  real chance. *Chance* and *odds* are reserved for facts, such as 1 in 1,000,000.
- The game is for people aged 20 and over, the age at which Thailand allows lottery tickets to be
  sold. Joining the arena requires a confirmation, and the birthday oracle refuses later birthdays.
- No reminders and no links to anyone who sells tickets or takes bets.

## Consequences

- Fewer reasons to come back every draw. That is the point.
- The confirmation is a statement by the visitor. We do not check documents, because collecting them
  would do more harm than good in a free game.
- The database table is still called `tickets`, so that old and new versions can run side by side
  during a release.
