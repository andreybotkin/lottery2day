"""Every model that ever made the main forecast, kept alive with a number of its own.

An edition is a method together with the exact network it used. It never changes. A better network
or a new method is a new edition, and the old one goes on forecasting next to it.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime

from lottery2day.forecasting.domain.evaluation import Ensemble
from lottery2day.forecasting.domain.forecast import Forecast, Origin
from lottery2day.forecasting.domain.methods import Method, assemble
from lottery2day.forecasting.domain.neural.network import DigitNet


@dataclass(frozen=True, slots=True)
class Edition:
    number: int
    """Its public address, counted from one."""
    method: Method
    network: DigitNet
    released_at: datetime

    def ensemble(self) -> Ensemble:
        """The model before it has seen any draw."""
        return assemble(self.method, self.network)


def record_in_service(
    published: Sequence[Forecast], simulated: Sequence[Forecast]
) -> list[Forecast]:
    """The record of the site while an edition is in service, oldest first.

    What the site published before a draw stays, whichever edition made it. The years before that
    are the blind simulation of the edition in service, so they change when a new one takes over.
    """
    live = [forecast for forecast in published if forecast.origin is Origin.LIVE]
    start = live[0].target_date if live else date.max
    return [forecast for forecast in simulated if forecast.target_date < start] + live
