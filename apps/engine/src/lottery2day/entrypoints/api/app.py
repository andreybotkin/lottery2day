"""The FastAPI application."""

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from sqlalchemy import text

from lottery2day.entrypoints.api.routes import draws, forecasts, play
from lottery2day.entrypoints.api.snapshot import SnapshotCache
from lottery2day.entrypoints.container import Container
from lottery2day.shared.errors import DomainError, NotAllowedError, NotFoundError

_STATUS = {
    NotFoundError: status.HTTP_404_NOT_FOUND,
    NotAllowedError: status.HTTP_401_UNAUTHORIZED,
}


def create_app(container: Container) -> FastAPI:
    app = FastAPI(
        title="Lottery2Day API",
        version="1.0.0",
        description=(
            "Draw history, sealed forecasts, oracles and the arena of lottery2day.com.\n\n"
            "**This is a game, not a recommendation to buy lottery tickets.** We accept no "
            "responsibility for any consequences of using it. The project is not connected with "
            "any lottery or lottery operator. It is a non-commercial open-source project, without "
            "advertising or paid features, for people aged 20 and over."
        ),
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        redoc_url=None,
    )
    app.state.container = container
    app.state.snapshots = SnapshotCache(container)
    for module in (draws, forecasts, play):
        app.include_router(module.router, prefix="/api/v1")

    @app.exception_handler(DomainError)
    def explain(_: Request, error: DomainError) -> JSONResponse:
        code = _STATUS.get(type(error), status.HTTP_409_CONFLICT)
        return JSONResponse({"detail": str(error)}, status_code=code)

    @app.get("/health/live", include_in_schema=False)
    def live() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/health/ready", include_in_schema=False)
    def ready() -> dict[str, str]:
        with container.engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return {"status": "ok"}

    return app
