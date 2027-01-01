FROM ghcr.io/astral-sh/uv:0.13-python3.14-trixie-slim@sha256:4648f52de7c1fa4f0c72f5db9e57aac7eb079ffa2c0be692b7fe39ac0fd50fd3 AS build
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
WORKDIR /app
COPY apps/engine/pyproject.toml apps/engine/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY apps/engine/README.md ./
COPY apps/engine/src ./src
RUN uv sync --frozen --no-dev --no-editable

FROM python:3.14-slim-trixie@sha256:6d1ef73b35eb9aa9e2e268517bc82e2e8ec7a74dbac397b46c70b020331084d0
# The venv has all the packages; pip of the base image carries its own vulnerable ones.
RUN python -m pip uninstall -y --root-user-action=ignore pip
ENV PATH=/app/.venv/bin:$PATH \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    OPENBLAS_NUM_THREADS=1 \
    LOTTERY2DAY_DATASET_PATH=/app/data/draws.jsonl \
    LOTTERY2DAY_ARTICLES_PATH=/app/data/journal
WORKDIR /app
COPY --from=build /app/.venv ./.venv
COPY apps/engine/alembic.ini ./
COPY apps/engine/migrations ./migrations
COPY data/thai-glo/draws.jsonl ./data/draws.jsonl
COPY data/journal ./data/journal
USER 10001:10001
EXPOSE 8000
CMD ["lottery2day", "api", "--host", "0.0.0.0"]
