"""Sealed forecasts, the record of every model and background training."""

from datetime import date

from fastapi import APIRouter

from lottery2day.draws.domain.model import Prize
from lottery2day.entrypoints.api.dependencies import ContainerDep, Limit, SnapshotDep
from lottery2day.entrypoints.api.schemas import (
    Edge,
    EdgePointOut,
    ForecastOut,
    HistoryEntryOut,
    ModelBoard,
    ModelHistory,
    ModelName,
    ModelStanding,
    Tally,
    Target,
    TrainingLog,
    TrainingRunOut,
    WeightPoint,
)
from lottery2day.entrypoints.api.snapshot import Snapshot
from lottery2day.forecasting.domain.edge import PROOF_BITS, edge_over_chance
from lottery2day.forecasting.domain.forecast import (
    CONSENSUS,
    MODELS,
    HistoryEntry,
    Origin,
    track_record,
)
from lottery2day.shared.errors import NotFoundError

router = APIRouter(tags=["forecasts"])


@router.get("/forecasts/current")
def get_current_forecast(snapshot: SnapshotDep) -> ForecastOut:
    """The sealed forecast for the next draw."""
    live = [forecast for forecast in snapshot.forecasts if forecast.origin is Origin.LIVE]
    if not live:
        raise NotFoundError("The first forecast has not been published yet")
    return ForecastOut.of(live[-1])


@router.get("/forecasts/{target_date}")
def get_forecast(target_date: date, container: ContainerDep) -> ForecastOut:
    forecast = container.forecasts.get(target_date)
    if forecast is None:
        raise NotFoundError(f"There is no forecast for {target_date}")
    return ForecastOut.of(forecast)


@router.get("/models/{model}/history/{prize}")
def get_model_history(model: ModelName, prize: Target, snapshot: SnapshotDep) -> ModelHistory:
    """Draw by draw, what a model picked and what came up."""
    entries = track_record(snapshot.forecasts, snapshot.draws, str(model), prize)
    simulated, live = _tallies(entries)
    return ModelHistory(
        model=str(model),
        prize=prize,
        simulated=simulated,
        live=live,
        entries=[HistoryEntryOut.of(entry) for entry in entries],
    )


@router.get("/models/{prize}")
def compare_models(prize: Target, snapshot: SnapshotDep) -> ModelBoard:
    """All models side by side, with the history of their weights in the consensus."""
    if not snapshot.forecasts:
        raise NotFoundError("The first forecast has not been published yet")
    current = snapshot.forecasts[-1].weights[prize]
    return ModelBoard(
        prize=prize,
        models=[_standing(snapshot, model, prize, current.get(model)) for model in MODELS],
        weights=[
            WeightPoint(target_date=forecast.target_date, weights=dict(forecast.weights[prize]))
            for forecast in snapshot.forecasts
        ],
    )


@router.get("/edge")
def get_edge(snapshot: SnapshotDep) -> Edge:
    """The measure of success: how much better than chance the main forecast has been so far."""

    def evidence(origin: Origin) -> list[EdgePointOut]:
        forecasts = [forecast for forecast in snapshot.forecasts if forecast.origin is origin]
        points = edge_over_chance(forecasts, snapshot.draws)
        return [EdgePointOut(held_on=point.held_on, bits=point.bits) for point in points]

    return Edge(
        proof_bits=PROOF_BITS,
        simulated=evidence(Origin.SIMULATED),
        live=evidence(Origin.LIVE),
    )


@router.get("/training")
def get_training_log(container: ContainerDep, limit: Limit = 30) -> TrainingLog:
    champion = container.training_runs.champion()
    return TrainingLog(
        total=container.training_runs.count(),
        champion=TrainingRunOut.of(champion) if champion else None,
        recent=[TrainingRunOut.of(run) for run in container.training_runs.recent(limit)],
    )


def _standing(snapshot: Snapshot, model: str, prize: Prize, weight: float | None) -> ModelStanding:
    entries = track_record(snapshot.forecasts, snapshot.draws, model, prize)
    simulated, live = _tallies(entries)
    return ModelStanding(
        model=model,
        weight=None if model == CONSENSUS else weight,
        simulated=simulated,
        live=live,
    )


def _tallies(entries: list[HistoryEntry]) -> tuple[Tally, Tally]:
    simulated = [entry for entry in entries if entry.origin is Origin.SIMULATED]
    live = [entry for entry in entries if entry.origin is Origin.LIVE]
    return Tally.of(simulated), Tally.of(live)
