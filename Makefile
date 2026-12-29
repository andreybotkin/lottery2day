.DEFAULT_GOAL := help
ENGINE := apps/engine
WEB := apps/web

.PHONY: help install check check-engine check-web api-types up down dataset network smoke

help: ## Show this help
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "%-14s %s\n", $$1, $$2}'

install: ## Install all dependencies
	cd $(ENGINE) && uv sync
	cd $(WEB) && pnpm install

check: check-engine check-web ## Run every check that CI runs

check-engine: ## Lint, type-check and test the engine
	cd $(ENGINE) && uv run ruff format --check . && uv run ruff check . && uv run mypy && uv run lint-imports && uv run pytest

check-web: ## Lint, type-check, test and build the web application
	cd $(WEB) && pnpm lint && pnpm typecheck && pnpm test && pnpm build

api-types: ## Regenerate the TypeScript types from the API schema
	cd $(ENGINE) && uv run lottery2day openapi ../web/openapi.json
	cd $(WEB) && pnpm api-types

up: ## Start the whole stack on http://localhost:3000
	docker compose up --build

down: ## Stop the stack and delete its data
	docker compose down --volumes

dataset: ## Rebuild the historical dataset from its sources
	cd $(ENGINE) && uv run lottery2day dataset

network: ## Train the neural network that ships with the engine (about half an hour)
	cd $(ENGINE) && uv run lottery2day network

smoke: ## Check a running site: make smoke URL=https://lottery2day.com
	python3 scripts/smoke.py $(or $(URL),http://localhost:3000)
