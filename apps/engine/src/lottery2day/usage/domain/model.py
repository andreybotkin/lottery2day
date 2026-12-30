"""What we note about a request of an AI assistant. Nothing in it points to a person."""

from collections.abc import Mapping
from dataclasses import dataclass
from enum import StrEnum


class Outcome(StrEnum):
    OK = "ok"
    REFUSED = "refused"
    """The tool answered that it cannot help, for example because there was no draw on that day."""
    FAILED = "failed"
    """The request did not reach a tool."""


@dataclass(frozen=True, slots=True)
class AssistantRequest:
    method: str
    """The method of the protocol, such as ``tools/call`` or ``initialize``."""
    tool: str | None
    arguments: Mapping[str, str | int]
    outcome: Outcome
    problem: str | None
    """What we answered when the outcome is not ``ok``."""
    duration_ms: int
    client: str | None
    """The name and version that the assistant gives itself. Many give it only on ``initialize``."""
    agent: str | None
    """The first product of the User-Agent header, such as ``openai-mcp/1.0.0``."""
