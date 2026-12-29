"""A polite HTTP client shared by the source adapters."""

import time
from typing import Any

import httpx

from lottery2day.draws.domain.ports import SourceUnavailableError

USER_AGENT = "lottery2day/1.0 (+https://lottery2day.com)"
_ATTEMPTS = 3
_BACKOFF_SECONDS = 2.0


def build_client() -> httpx.Client:
    return httpx.Client(
        headers={"User-Agent": USER_AGENT}, timeout=httpx.Timeout(30.0), follow_redirects=True
    )


def fetch(client: httpx.Client, method: str, url: str, **options: Any) -> httpx.Response:
    """Request a page, retrying transport and server errors with a growing pause."""
    failure = "no attempt was made"
    for attempt in range(_ATTEMPTS):
        if attempt:
            time.sleep(_BACKOFF_SECONDS * attempt)
        try:
            response = client.request(method, url, **options)
        except httpx.TransportError as error:
            failure = repr(error)
            continue
        if not response.is_server_error:
            return response
        failure = f"HTTP {response.status_code}"
    raise SourceUnavailableError(f"{url}: {failure}")
