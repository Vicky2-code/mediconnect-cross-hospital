# MediConnect developer tasks. Works with GNU Make on POSIX and on Windows (Git Bash).
# PowerShell users can use the equivalent scripts in scripts/ instead.

SHELL := /bin/sh

ifeq ($(OS),Windows_NT)
VENV_PY := .venv/Scripts/python.exe
PY_HOST := py -3.12
else
VENV_PY := .venv/bin/python
PY_HOST := python3
endif

ROOT_PY := backend/$(VENV_PY)
NPM ?= npm
COMPOSE ?= docker compose
COMPOSE_ENV ?= --env-file backend/.env

.PHONY: help setup dev dev-backend dev-web seed test mobile db up check

help: ## List available targets
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | sort

setup: ## Create backend venv, install dev requirements, copy .env, migrate and seed
	@if [ ! -d backend/.venv ]; then $(PY_HOST) -m venv backend/.venv; fi
	$(ROOT_PY) -m pip install -r backend/requirements-dev.txt
	@if [ ! -f backend/.env ]; then cp backend/.env.example backend/.env && echo "Created backend/.env from example"; fi
	cd backend && $(VENV_PY) manage.py migrate
	cd backend && $(VENV_PY) manage.py seed_demo

dev: ## Run the API (:8000) and web app (:5173) together; Ctrl+C to stop
	$(MAKE) -j2 dev-backend dev-web

dev-backend: ## Run the Django API on http://localhost:8000
	cd backend && $(VENV_PY) manage.py runserver 0.0.0.0:8000

dev-web: ## Run the Vite dev server on http://localhost:5173
	cd web && $(NPM) run dev

seed: ## Seed demo data (non-destructive; skips if already seeded)
	cd backend && $(VENV_PY) manage.py seed_demo

test: ## Run backend pytest, then web typecheck and production build
	cd backend && $(VENV_PY) -m pytest
	cd web && $(NPM) run typecheck && $(NPM) run build

mobile: ## Install (if needed) and start the Expo dev server
	@if [ ! -d mobile/node_modules ]; then cd mobile && $(NPM) install; fi
	cd mobile && $(NPM) start

db: ## Start only the healthchecked PostgreSQL 16 container
	$(COMPOSE) $(COMPOSE_ENV) up -d db

up: ## Build and run PostgreSQL + API + web (profile: app)
	$(COMPOSE) $(COMPOSE_ENV) --profile app up --build

check: ## Django system check and API schema/docs smoke test via pytest
	cd backend && $(VENV_PY) manage.py check
	cd backend && $(VENV_PY) -m pytest tests/test_api.py::test_openapi_schema_and_docs
