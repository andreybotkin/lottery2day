# Engine

The Python side of Lottery2Day: draw history, forecasting and the HTTP API.

```bash
uv sync
uv run alembic upgrade head      # needs PostgreSQL, see LOTTERY2DAY_DATABASE_URL
uv run lottery2day worker        # loads history, simulates the past, publishes, trains
uv run lottery2day api           # http://localhost:8000/api/docs
uv run lottery2day article FILE  # publishes an article of the blog, - reads the standard input
```

| Variable | Default | Meaning |
|---|---|---|
| `LOTTERY2DAY_DATABASE_URL` | local PostgreSQL | SQLAlchemy URL with the `postgresql+psycopg` driver |
| `LOTTERY2DAY_DATASET_PATH` | `../../data/thai-glo/draws.jsonl` | History loaded into an empty database |
| `LOTTERY2DAY_ARTICLES_PATH` | `../../data/journal` | Articles that ship with a release |
| `LOTTERY2DAY_TRAINING_INTERVAL_HOURS` | `6` | Pause between background training runs |
| `LOTTERY2DAY_LOG_LEVEL` | `INFO` | Level of the JSON logs |

Database tests run when `TEST_DATABASE_URL` points to an empty database. **Its `public` schema is
dropped**, so never use one that holds data.

The layers and contexts are described in [the architecture overview](../../docs/architecture.md).
`uv run lint-imports` enforces them.
