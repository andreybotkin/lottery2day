"""Where the web application reports what assistants asked for.

The web application forwards only ``GET /api/...`` to the engine, so nobody outside reaches this.
"""

from fastapi import APIRouter, status

from lottery2day.entrypoints.api.dependencies import ContainerDep
from lottery2day.entrypoints.api.schemas import AssistantRequests

router = APIRouter(include_in_schema=False)


@router.post("/assistant-requests", status_code=status.HTTP_204_NO_CONTENT)
def add_assistant_requests(report: AssistantRequests, container: ContainerDep) -> None:
    container.assistant_requests.add([request.to_domain() for request in report.requests])
