# 0025: The result within minutes

**Status:** accepted, replaces the pace set in [0007](0007-polite-sources.md)

## Context

On 2 January 2027 newspapers had the result while the site still showed the draw before. The
official API went on naming the previous draw as the latest one. We took that for a good answer, so
we never asked the next source. Sanook answered with a check for robots, which left a single source.
Even without these faults we looked only every ten minutes, and a lesson of the neural network could
hold up the worker for minutes more. On the day of a draw the result is what people come for.

## Decision

- All sources that know the latest draw are asked at the same time, and the newest draw wins.
- Thairath and Khaosod join them. Both allow robots, list every prize and show the draw of the day.
- From 14:30 we ask every minute until two sources agree and every prize is known, and after 18:00
  every ten minutes. Then we return to every eight hours.
- A result counts once all four headline prizes are out, because forecasts learn from all four.
- A source that is away for a moment takes nothing back: neither a prize nor a confirmation.
- The network does not train while the result is awaited.
- From the broadcast until midnight the home page opens with the result, followed by what the sealed
  forecast had said. The page looks for news every half a minute while it is on the screen.

A refusal still counts as "unavailable", and we still never work around one.

## Consequences

The result appears about a minute and a half after the first source has it, marked as coming from one
source until a second agrees. The next forecast still waits for that second source. On a draw
afternoon a source gets one or two small requests a minute from us, usually for less than two hours.
Since the first release Thairath has refused requests from our server, though not from elsewhere. So
in production the result rests on GLO, Khaosod, lottery.co.th and Sanook.

The hits of a day stand next to the chance of hitting something by luck, as everywhere on the site.
