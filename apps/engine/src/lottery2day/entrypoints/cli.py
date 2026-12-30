"""Command line: ``lottery2day api | worker | dataset | network | article | openapi``."""

import argparse
import json
import sys
from collections.abc import Sequence
from pathlib import Path

import uvicorn

from lottery2day.draws.infrastructure import dataset
from lottery2day.draws.infrastructure.sources.http import build_client
from lottery2day.entrypoints.api.app import create_app
from lottery2day.entrypoints.container import Container
from lottery2day.entrypoints.worker import Worker
from lottery2day.forecasting.domain.neural import school
from lottery2day.forecasting.infrastructure import weights
from lottery2day.journal.infrastructure import files
from lottery2day.platform.logging import configure_logging
from lottery2day.platform.settings import Settings


def main(arguments: Sequence[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="lottery2day", description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    api = commands.add_parser("api", help="serve the HTTP API")
    api.add_argument("--host", default="127.0.0.1")
    api.add_argument("--port", type=int, default=8000)
    commands.add_parser("worker", help="follow draws, publish forecasts and train")
    commands.add_parser("dataset", help="rebuild the historical dataset from its sources")
    commands.add_parser("network", help="train the neural network that ships with the engine")
    article = commands.add_parser("article", help="publish or replace articles of the blog")
    article.add_argument("files", nargs="+", help="TOML files, or - for the standard input")
    openapi = commands.add_parser("openapi", help="write the API schema to a file")
    openapi.add_argument("path", type=Path)
    options = parser.parse_args(arguments)

    settings = Settings()
    configure_logging(settings.log_level)
    match options.command:
        case "api":
            app = create_app(Container(settings))
            # Nobody keeps a record of requests, see ADR 0015.
            uvicorn.run(
                app, host=options.host, port=options.port, log_config=None, access_log=False
            )
        case "worker":
            Worker(Container(settings)).run()
        case "dataset":
            dataset.write(dataset.build(build_client()), settings.dataset_path)
        case "network":
            weights.FOUNDATION_FILE.write_bytes(weights.to_bytes(school.found()))
        case "article":
            articles = [files.parse(_read(name)) for name in options.files]
            Container(settings).publish_articles.execute(articles)
        case "openapi":
            schema = create_app(Container(settings)).openapi()
            options.path.write_text(json.dumps(schema, indent=2) + "\n", encoding="utf-8")


def _read(name: str) -> str:
    return sys.stdin.read() if name == "-" else Path(name).read_text(encoding="utf-8")
