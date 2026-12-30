"""Every way in which the main forecast has ever been made. Old ones are kept, so they still run.

A new method gets a new name here and a founding network of its own. The old ones must keep giving
the forecasts they once gave; ``tests/forecasting/test_methods.py`` holds them to it.
"""

from collections.abc import Mapping
from datetime import UTC, datetime
from enum import StrEnum

from lottery2day.forecasting.domain.aggregation import TrustPool, VotePool
from lottery2day.forecasting.domain.evaluation import Ensemble, build_experts
from lottery2day.forecasting.domain.neural.features import EarlyMemory, Memory
from lottery2day.forecasting.domain.neural.network import DigitNet


class Method(StrEnum):
    VOTE = "vote"
    """The experts vote, and Hedge gives more votes to those who were right."""

    SUM = "sum"
    """What the experts know is added up, and the network reads better evidence (ADR 0017, 0018)."""


RELEASED: Mapping[Method, datetime] = {
    Method.VOTE: datetime(2026, 12, 29, 8, 10, tzinfo=UTC),
    Method.SUM: datetime(2026, 12, 30, 12, 6, tzinfo=UTC),
}
"""When each method took over, oldest first."""

CURRENT = list(RELEASED)[-1]


def assemble(method: Method, network: DigitNet) -> Ensemble:
    """The complete model as it was on its first day, before it has seen any draw."""
    match method:
        case Method.VOTE:
            return Ensemble(build_experts(network, EarlyMemory()), VotePool)
        case Method.SUM:
            return Ensemble(build_experts(network, Memory()), TrustPool)
