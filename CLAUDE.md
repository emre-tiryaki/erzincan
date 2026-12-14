# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Hackathon project ("erzincan hackathon"). The repository is currently empty apart from `README.md`: no language, framework, build system, or tests have been chosen yet.

## Team Workflow

A 3-person team works in this repo. Follow these rules exactly so everyone's work stays consistent:

- Make every change on its own branch. Never commit directly to `main`. Name branches by type: `feat/...`, `fix/...`, `docs/...`, `chore/...`.
- Write every commit in Conventional Commits format: `<type>(<optional scope>): <description>`, e.g. `feat(auth): add login endpoint`. Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `style`, `perf`, `build`, `ci`.
- Keep each change minimal: write the least code that fully delivers what was asked. No speculative abstractions, no unrequested features, no refactors outside the task's scope.

## Documentation

- Keep all project documentation as Markdown (`.md`) files under `docs/`, except `README.md` and `CLAUDE.md`, which stay in the root.
- One document per topic, e.g. `docs/backend-architecture.md`, `docs/database-architecture.md`. Use lowercase kebab-case file names.
- Read the relevant `docs/` file before changing that area. When a change alters a documented design, update its document in the same branch.

## Commands

None yet. When a stack is added, record the build, lint, test, and single-test commands here.

## Architecture

Not yet defined. Detailed architecture belongs in `docs/` (see Documentation); keep only a short overview with links here.
