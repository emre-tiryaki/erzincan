# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**Kazı Orkestratörü**: a smart-city hackathon project (12 hours, 3-person team). Full description: [docs/proje-desc.md](docs/proje-desc.md).

Different utilities dig up the same street repeatedly; when one job is delayed, the shared plan breaks. The app recalculates the excavation plan after a delay and compares options by finish date, delay days, number of excavations, estimated cost, and rationale.

- It only recommends. Decisions and permits stay with AYKOME; never present output as a decision.
- Focus is post-delay decision support, not joint scheduling or conflict detection. The only conflict check is a simple same-street depth warning on the map (#67).
- Scheduling rules: emergency repairs are never postponed; deep lines go before shallow ones (exception: unverified option B); final asphalt is always last.
- Demo flow: "Demo verisini yükle" on the empty map (`POST /demo`) → initial plan → water job is delayed → plan breaks → new options with costs and rationale.
- Out of scope: login screen, shared-trench optimization, real agency integrations. The app ships no seed or synthetic records: web and mobile show only what is in the database; the demo jobs are written only when someone asks for them with `POST /demo` on an empty database. Cost unit parameters are synthetic.

## Stack

- Backend: Fastify (TypeScript)
- Frontend: React (TypeScript)

## Team Workflow

A 3-person team works in this repo. Follow these rules exactly so everyone's work stays consistent:

- Make every change on its own branch. Never commit directly to `main`. Name branches by type: `feat/...`, `fix/...`, `docs/...`, `chore/...`.
- Write every commit in Conventional Commits format: `<type>(<optional scope>): <description>`, e.g. `feat(auth): add login endpoint`. Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `style`, `perf`, `build`, `ci`.
- Keep each change minimal: write the least code that fully delivers what was asked. No speculative abstractions, no unrequested features, no refactors outside the task's scope.

## Issue Workflow

Work happens one GitHub issue at a time, step by step. Start an issue with `/issue <number>` (see `.claude/skills/issue/SKILL.md`).

- **One issue at a time.** Work only on the issue you were asked for. Never move on to the next issue by yourself, and never do another issue "while you're at it".
- **Branch:** `<type>/<issue-number>-<short-name>`, e.g. `feat/12-api-skeleton`, cut from the latest `main`.
- **Scope:** Do exactly the issue's "Yapılacaklar" and "Tamamlanma ölçütü", nothing more. If you notice out-of-scope work, suggest a new issue instead of writing code.
- **Order:** Before starting, check the order written in the parent issue (e.g. #2: #12 → #13, #18 → #14, #15, #17 → #16 → #19 → #20) and any `blocked-by`. If a dependency is still open, stop and ask the user.
- **Tests are required.** Every issue that touches code ships with its own tests. Write the tests first and see them fail, then write the code (TDD). Never open a PR without tests. Tests cover that issue's behavior:
  - API: each endpoint via Fastify `inject`, for the success response and the error cases.
  - Data and algorithm: unit tests, especially for the scheduling rules (emergency repairs never postponed, deep lines first, final asphalt last).
  - Frontend: component tests.
  - Exception: the test setup arrives in #13. For #12, verify `/health` with curl; its test is added in #13.
- **Finish:** The full test suite and lint pass and the completion criterion is verified by a command. Then open a PR whose body contains `Closes #<number>`, the added tests and the test output, and **stop**. Report the PR link and suggest the next issue. A human reviews and merges.

## Documentation

- Keep all project documentation as Markdown (`.md`) files under `docs/`, except `README.md` and `CLAUDE.md`, which stay in the root.
- One document per topic, e.g. `docs/backend-architecture.md`, `docs/database-architecture.md`. Use lowercase kebab-case file names.
- Read the relevant `docs/` file before changing that area. When a change alters a documented design, update its document in the same branch.

## Commands

Planner (`planner/`, Node 22.18+ runs its TypeScript natively, no install needed):

- Test: `cd planner && npm test`
- Typecheck: `cd planner && npm run typecheck`
- Single test: `cd planner && node --test --test-name-pattern="<name>" src/planner.test.ts`

Backend (`backend/`, Fastify; run `npm install` first):

- Dev server (watch mode, port 3000 or `PORT`; CORS allows `CORS_ORIGIN`, default `http://localhost:5173`): `cd backend && npm run dev`
- Build to `dist/` (compiled from the repo root, so it includes `planner/` and `shared/`): `cd backend && npm run build`
- Start the built server: `cd backend && npm start`
- SQLite storage: `DB_PATH` defaults to `backend/data/demo.sqlite`. Custom relative paths resolve from the process working directory. The first start creates the database with only the real Erzincan streets (OSM, `backend/src/erzincan-streets.json`), no jobs or synthetic records. Schema version is 5 (`jobs.earliest_day`); older files are migrated as described in [docs/data-model.md](docs/data-model.md#sqlite-deposu). Tests pass `demoData` from `shared/test-data.ts` to `buildApp` and use `:memory:` or a temporary file to verify persistence.
- Health check: `curl localhost:3000/health`
- Test (Vitest; API tests use Fastify `inject` on `buildApp({ logger: false })`): `cd backend && npm test`
  `src/build.test.ts` also builds and starts the compiled server on port 3999.
- Single test: `cd backend && npx vitest run -t "<name>"`
- End-to-end demo flow (`/plan` → `/delay` → `/options` → `/reset`, must be green before frontend work): `cd backend && npx vitest run src/demo-flow.test.ts`
- Typecheck: `cd backend && npm run typecheck`
- Lint (ESLint + Prettier check): `cd backend && npm run lint`
- Format with Prettier: `cd backend && npm run format`

Docker (backend + frontend, build context is the repo root):

- Start: `docker compose up --build` (web UI `http://localhost:8080`, API `http://localhost:3000`)
- Stop: `docker compose down`

CI (`.github/workflows/ci.yml`) runs planner type checks and tests, backend type checks, lint and tests, and the frontend build and tests on every PR to `main`.

Frontend (`frontend/`, Vite + React + TypeScript + Tailwind v4 + Motion):

- Install: `cd frontend && npm install`
- Dev server (needs the backend running): `cd frontend && npm run dev`
- Test: `cd frontend && npm test`
- Typecheck: `cd frontend && npm run typecheck`
- Build: `cd frontend && npm run build`

Mobile (`mobile/`, Expo + React Native, end-user app):

- Install: `cd mobile && npm install`
- Dev server (scan QR with Expo Go; needs the backend running): `cd mobile && npx expo start`
- Test: `cd mobile && npm test`
- Typecheck: `cd mobile && npm run typecheck`

## Architecture

Detailed architecture belongs in `docs/` (see Documentation); keep only a short overview with links here.

- `shared/`: Common data types and test-only fixture data (`test-data.ts`). The backend serves plan data from SQLite. See [docs/data-model.md](docs/data-model.md).
- `backend/`: Fastify API. Endpoints, example requests and responses, and the error shape: [docs/api.md](docs/api.md). `src/app.ts` builds the app (`buildApp`: CORS, routes, and the shared error shape `{ error: { code, message } }`), `src/server.ts` starts it. `src/plan.ts`: `GET /plan` (demo jobs and their initial plan, with a response schema). `src/jobs.ts`: `POST /jobs` (saves a job defined on the web map; creates its agency by name; rejects jobs the planner cannot schedule). `src/demo.ts`: `POST /demo` (writes the demo jobs from `shared/test-data.ts` onto Fevzi Paşa Caddesi of an empty database; 409 otherwise). `src/delay.ts`: `POST /delay` (records the delay in the store and returns the broken plan: the delayed job shifted, plus the jobs it now overlaps). `src/reset.ts`: `POST /reset` (clears the delay and returns the initial plan, so the demo replays without a restart). `src/options.ts`: `GET /options` (planner `generateOptions` for the active delay; `{ delay: null, options: [] }` before any delay). `src/breakpoints.ts`: `GET /breakpoints?jobId=` (planner `findBreakpoints`: 0–60 day delay bands, shown by the slider in the delay panel).
- `planner/`: framework-free TypeScript that builds the initial plan and post-delay options. See [docs/planner-algorithm.md](docs/planner-algorithm.md).
- `mobile/`: Expo app for residents to see works on their street; reads `/plan` and `/options` through the frontend API client (base URL `EXPO_PUBLIC_API_URL`, default the Expo dev machine on port 3000). See [docs/mobile-app.md](docs/mobile-app.md).
- `frontend/`: React UI with four hash routes (harita, plan, gecikme, secenekler). `frontend/src/api.ts` is the HTTP client for the backend (base URL `VITE_API_URL`, default `http://localhost:3000`); `src/plan-data.tsx` loads `/plan` once and sends delays. The map page's "3B model" button opens `src/components/StreetModel.tsx`: a three.js (react-three-fiber) model of the selected street's underground, every line recorded on it at its real depth (`street-model.ts`), lazy-loaded. `src/components/ConflictCheck.tsx` marks recorded lines of different agencies closer than 0.3 m in depth on the same street red (planner `findDepthConflicts`). Line depths come from the job type (`jobKinds` in `src/format.ts`). Tests route `fetch` to an in-process backend (`src/backend-fetch.ts`).
