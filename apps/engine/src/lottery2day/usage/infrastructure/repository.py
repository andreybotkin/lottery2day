"""Requests of assistants in PostgreSQL."""

from collections.abc import Sequence
from dataclasses import asdict

from sqlalchemy import Engine, insert

from lottery2day.platform.database import assistant_requests
from lottery2day.usage.domain.model import AssistantRequest


class SqlAssistantRequestLog:
    def __init__(self, engine: Engine) -> None:
        self._engine = engine

    def add(self, requests: Sequence[AssistantRequest]) -> None:
        if not requests:
            return
        with self._engine.begin() as connection:
            connection.execute(insert(assistant_requests), [asdict(it) for it in requests])
