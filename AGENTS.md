# SkillBridge — Agent Guide (Codex)

## What we're building
A career-pivot web app on Singapore's SkillsFuture Skills Framework. A user picks a
job role; the app shows adjacent roles ranked by skill transferability, with the
shared and missing skills made explicit. Full spec: docs/PRD.md.

## Stack
- Backend: FastAPI + Pydantic, Python 3.12. Data pipeline in pandas.
- Frontend: React + TypeScript (Vite).

## Non-negotiable rules
1. **Explainability:** every recommendation endpoint returns its reasoning
   (transfer score + counts + shared list + ranked missing list), never a bare
   result. See docs/judging-rubric.md.
2. **Normalize before matching:** map sectoral skills to Unique Skill IDs before any
   overlap math (this happens in the build step). See docs/data-model.md. Never
   match on raw skill strings if the mapping data is available.
3. **Actionable, not overwhelming:** rank missing skills and surface a "learn first"
   next step; never render a flat equal-weight skill cloud.
4. **Type everything:** no `any` in TypeScript. Frontend interfaces mirror the
   Pydantic response models exactly.

## Project layout (actual)
- backend/app/main.py          — FastAPI app + endpoints.
- backend/app/models.py        — Pydantic models (the API contract).
- backend/app/data_loader.py   — loads backend/data/roles.generated.json at runtime.
- backend/scripts/build_dataset.py — offline step: reads the SkillsFuture xlsx and
  writes backend/data/roles.generated.json. Skill normalization belongs here.
- backend/data/roles.generated.json — generated artifact (do not hand-edit).
- backend/requirements.txt
- frontend/src/main.tsx        — the React app (primary UI lives here).
- frontend/src/styles.css
- docs/                        — PRD, data model, judging rubric (read for context).
- jobsandskills-skillsfuture-...xlsx — the raw SkillsFuture dataset (repo root).

## Commands
- Build the dataset: `cd backend && python scripts/build_dataset.py`
- Backend dev:       `cd backend && uvicorn app.main:app --reload`
- Frontend dev:      `cd frontend && npm run dev`
- Frontend build:    `cd frontend && npm run build`

## Working style
- For any non-trivial task, outline the plan and wait for approval before coding.
- Keep changes scoped to the requested task; do not refactor unrelated code.
- Keep approval gates on (no full-auto).
- frontend/src/main.tsx is currently monolithic; when it grows, split into
  components under frontend/src/components/ rather than expanding one file.
