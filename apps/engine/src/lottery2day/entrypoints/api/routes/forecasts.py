"""Sealed forecasts, the record of every model and background training.

Whatever is said about the past belongs to an edition: the one named in the request, or else the one
in service together with everything the site published live.
"""

from datetime import date

from fastapi import APIRouter

from lottery2day.entrypoints.api.dependencies import (
    ContainerDep,
    EditionNumber,
    Limit,
    RecordDep,
    SnapshotDep,
)
from lottery2day.entrypoints.api.schemas import (
    Edge,
    EdgePointOut,
    ForecastOut,
    HistoryEntryOut,
    ModelBoard,
    ModelHistory,
    ModelName,
    ModelStanding,
    Tallies,
    Target,
    TrainingLog,
    TrainingRunOut,
    WeightPoint,
)
from lottery2day.forecasting.domain.edge import PROOF_BITS, edge_over_chance
from lottery2day.forecasting.domain.forecast import (
    CONSENSUS,
    MODELS,
    Origin,
    track_record,
)
from lottery2day.shared.errors import NotFoundError

router = APIRouter(tags=["forecasts"])


@router.get("/forecasts/current")
def get_current_forecast(snapshot: SnapshotDep) -> ForecastOut:
    """The sealed forecast for the next draw."""
    if not snapshot.forecasts or snapshot.forecasts[-1].origin is not Origin.LIVE:
        raise NotFoundError("The first forecast has not been published yet")
    return ForecastOut.of(snapshot.forecasts[-1], snapshot.in_service)


@router.get("/forecasts/{target_date}")
def get_forecast(
    target_date: date, snapshot: SnapshotDep, record: RecordDep, edition: EditionNumber = None
) -> ForecastOut:
    forecast = next((it for it in record if it.target_date == target_date), None)
    if forecast is None:
        raise NotFoundError(f"There is no forecast for {target_date}")
    author = edition or snapshot.authors.get(target_date, snapshot.in_service)
    return ForecastOut.of(forecast, author)


@router.get("/models/{model}/history/{prize}")
def get_model_history(
    model: ModelName, prize: Target, snapshot: SnapshotDep, record: RecordDep
) -> ModelHistory:
    """Draw by draw, what a model picked and what came up."""
    entries = track_record(record, snapshot.draws, str(model), prize)
    tallies = Tallies.of(entries)
    return ModelHistory(
        model=str(model),
        prize=prize,
        simulated=tallies.simulated,
        live=tallies.live,
        entries=[HistoryEntryOut.of(entry) for entry in entries],
    )


@router.get("/models/{prize}")
def compare_models(prize: Target, snapshot: SnapshotDep, record: RecordDep) -> ModelBoard:
    """All models side by side, with the history of their weights in the consensus."""
    if not record:
        raise NotFoundError("The first forecast has not been published yet")
    current = record[-1].weights[prize]

    def standing(model: str) -> ModelStanding:
        tallies = Tallies.of(track_record(record, snapshot.draws, model, prize))
        weight = None if model == CONSENSUS else current.get(model)
        return ModelStanding(
            model=model, weight=weight, simulated=tallies.simulated, live=tallies.live
        )

    return ModelBoard(
        prize=prize,
        models=[standing(model) for model in MODELS],
        weights=[
            WeightPoint(target_date=forecast.target_date, weights=dict(forecast.weights[prize]))
            for forecast in record
        ],
    )


@router.get("/edge")
def get_edge(snapshot: SnapshotDep, record: RecordDep) -> Edge:
    """The measure of success: how much better than chance the main forecast has been so far."""

    def evidence(origin: Origin) -> list[EdgePointOut]:
        forecasts = [forecast for forecast in record if forecast.origin is origin]
        return [EdgePointOut.of(point) for point in edge_over_chance(forecasts, snapshot.draws)]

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
