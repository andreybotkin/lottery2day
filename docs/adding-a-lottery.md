# Adding a lottery

The catalogue in `apps/engine/src/lottery2day/catalog/lotteries.py` lists the lotteries in
development. To bring one to life:

1. **Rules.** Check the format against the operator's site. `jackpot_odds` is derived from the rules,
   so add the published odds to `tests/catalog/test_lotteries.py` as a cross-check.
2. **History.** Find at least two independent sources and check their terms. Write one adapter per
   source that returns a `Claim`, and test it against a trimmed copy of a real answer.
3. **Calendar.** Describe the draw days, the time sales close and known exceptions.
4. **Targets.** Digit lotteries can reuse `DigitDistribution`. "Pick k of n" games need a
   distribution over subsets, with its own log loss, before the experts can work on them.
5. **Simulation.** Run the blind simulation and look at the randomness audit before publishing.
6. **Web.** Add the texts in every language and switch the status to `LIVE`.

Open an issue with the *Lottery* form first, so that the sources can be discussed.
