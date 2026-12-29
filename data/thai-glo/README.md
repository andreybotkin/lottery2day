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

| Name | Covers | Link |
|---|---|---|
| `thai-lotto-archive` | December 2006 onwards, all prizes | [vicha-w/thai-lotto-archive](https://github.com/vicha-w/thai-lotto-archive) |
| `ml-thai-lottery` | January 1995 to July 2016, headline prizes | [zugetor/Machine-Learning-for-thai-Lottery](https://github.com/zugetor/Machine-Learning-for-thai-Lottery) |
| `thai-government-lottery-results` | September 2000 to April 2024, two-digit prize | [ANTDPU/ThaiGovernmentLotteryResults](https://huggingface.co/datasets/ANTDPU/ThaiGovernmentLotteryResults) |
| `lottery.co.th` | 2016 onwards, headline prizes | [lottery.co.th](https://www.lottery.co.th/) |
| `sanook.com` | Asked only when the others disagree | [news.sanook.com/lotto](https://news.sanook.com/lotto/) |

Winning numbers are published facts. Thank you to everyone who collected them. Always check a real
ticket with the [Government Lottery Office](https://www.glo.or.th/).

Rebuild the file with `make dataset`.
