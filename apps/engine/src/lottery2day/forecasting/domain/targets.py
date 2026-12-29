"""The prizes we forecast and the shape of their numbers."""

from lottery2day.draws.domain.model import HEADLINE_PRIZES, NUMBER_LENGTH, Prize

TARGETS = HEADLINE_PRIZES
DIGITS = 10


def positions(target: Prize) -> int:
    return NUMBER_LENGTH[target]
