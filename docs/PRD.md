# SkillBridge — Product Requirements Document

> Reconstructed from the working prototype, the PyCon SG 2026 hackathon brief, and
> prior design discussions (the original Notion PRD was not machine-readable).
> Reconcile against the Notion original and edit any divergence before treating
> this as the source of truth.

## 1. Summary
SkillBridge is a web app that helps a person discover **adjacent job roles they can
realistically pivot into**, based on the skills they already have. Given a starting
role, it surfaces nearby roles ranked by how many of the target role's skills the
user already shares, and shows exactly which skills transfer and which are missing —
using Singapore's SkillsFuture Skills Framework dataset.

## 2. Problem
People exploring a career move hit two failures with existing tools:
- They can't see which roles are *actually reachable* from where they are now.
- When shown a target role, they get an overwhelming flat list of required skills,
  with no sense of what they already have or what to learn first.

## 3. Target user
A working adult or student in Singapore considering a lateral or upward career move,
who wants a concrete, low-retraining pathway rather than a generic course catalogue.

## 4. Hackathon alignment (Job & Skills Track — primary)
This is a "Career Pathfinder / role-to-skill map" build. It must satisfy the two
product criteria the judges named (see docs/judging-rubric.md):
1. Explain *why* a recommendation is shown, using dataset logic.
2. Offer actionable pathways, not overwhelming skill sets.

## 5. Core features
### 5.1 Role browser (built)
- Searchable list of job roles (search by role, sector, or track).
- Each entry shows role title, sector / track, and a skill count.

### 5.2 Selected role view (built)
- Full role description, sector / track, and total skill count from the dataset.

### 5.3 Adjacent roles (built)
- For the selected role, list nearby roles ranked by transferability.
- Per adjacent role: a transfer score (% of the target role's skills the user
  already shares), the list of **shared** skills, and the list of **missing** skills.

### 5.4 Actionable gap (roadmap — highest-priority improvement)
- Rank missing skills by transferability / importance.
- Surface a clear "learn these first" next step instead of a flat skill cloud.

## 6. Explainability contract
Every recommendation must expose its reasoning, not just a result:
- the transfer score AND the counts behind it (shared / total target skills),
- the explicit list of shared skills (why this role is reachable),
- the explicit list of missing skills (what stands between user and target).

See docs/judging-rubric.md for the response shape.

## 7. Data
SkillsFuture Skills Framework (Q2 2026 dataset) + Unique Skills List (Jun 2026) +
TSC-to-Unique-Skills mapping (Jun 2026). See docs/data-model.md for entities, join
keys, and the normalization pipeline.

## 8. Tech stack
- Backend: FastAPI + Pydantic (Python 3.12); pandas for the data pipeline.
- Frontend: React + TypeScript (Vite); card/list layout for roles and matches.
- Containerised with Docker Compose.

## 9. Out of scope (for the hackathon)
- User accounts / auth.
- Live job-market scraping.
- Persisting user progress.
- Multi-language UI.

## 10. Success criteria
- A judge can follow the arc "I'm here -> I can go here -> here's my gap -> here's my
  first step" in under 30 seconds without explanation.
- Every recommendation is interrogable (the "why" is visible).
- The full role -> adjacent -> gap flow works on the real dataset without errors.
