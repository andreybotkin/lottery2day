# Thai government lottery draws

`draws.jsonl` holds one JSON object per draw, oldest first, from 16 January 1995 onwards.

| Field | Meaning |
|---|---|
| `date` | The day the draw was held |
| `verification` | `confirmed`: at least two sources agree on the first and the two-digit prize. `single_source`: only one source covers one of them |
| `sources` | Every source that was compared |
| `prizes` | Winning numbers per prize, sorted. `front3` exists since September 2015; before that, `last3` had four numbers |
| `dissent` | What a source said when it was outvoted |

We found no public machine-readable source for draws before 1995.

## Sources

| Name | Covers | Link | Licence |
|---|---|---|---|
| `thai-lotto-archive` | December 2006 onwards, all prizes | [vicha-w/thai-lotto-archive](https://github.com/vicha-w/thai-lotto-archive) | None stated |
| `ml-thai-lottery` | January 1995 to July 2016, headline prizes | [zugetor/Machine-Learning-for-thai-Lottery](https://github.com/zugetor/Machine-Learning-for-thai-Lottery) | None stated |
| `thai-government-lottery-results` | September 2000 to April 2024, two-digit prize | [ANTDPU/ThaiGovernmentLotteryResults](https://huggingface.co/datasets/ANTDPU/ThaiGovernmentLotteryResults) | MIT |
| `lottery.co.th` | 2016 onwards, headline prizes | [lottery.co.th](https://www.lottery.co.th/) | Website, none stated |
| `sanook.com` | Asked only when the others disagree | [news.sanook.com/lotto](https://news.sanook.com/lotto/) | Website, none stated |

Licences were checked on 29 December 2026. We copied no code, texts or files from these sources, only
winning numbers, which we compared, corrected and arranged ourselves. Winning numbers are facts, and
section 7(1) of the Thai Copyright Act leaves mere facts and news of the day unprotected. A collection
of facts can still be protected in some countries. "None stated" therefore means that we have no
express permission, not that we have one. If you maintain one of these sources and want it removed or
credited differently, open an issue.

Thank you to everyone who collected the numbers. Always check a real
ticket with the [Government Lottery Office](https://www.glo.or.th/).

Rebuild the file with `make dataset`.
