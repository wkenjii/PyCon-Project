# SkillBridge — Data Model & Pipeline

## Source files (SkillsFuture)
1. **Skills Framework Dataset (Q2 2026)** — the core: job roles -> key tasks ->
   skills, across 38 sectors, with proficiency levels. Multi-tab Excel workbook.
2. **Unique Skills List (Jun 2026)** — the canonical, de-duplicated master
   vocabulary of skills (Skills Framework 2.0 language).
3. **TSC-to-Unique-Skills Mapping (Jun 2026)** — crosswalk linking each sectoral
   skill to its equivalent Unique Skill(s).

## Why normalization matters
The same underlying skill can be written differently across sectors. If overlap is
computed on raw skill strings, two roles that genuinely share a skill may not match.
Normalize every sectoral skill to its canonical Unique Skill ID via the mapping file
BEFORE any overlap computation. This turns matching into an ID-match, not a fragile
string-match — and is itself an explainability point worth citing to judges.

## Core entities
- **Sector** — one of 38 (e.g. "Media").
- **Track** — sub-grouping within a sector (e.g. "Production Technical Services").
- **Role** — a job role. Fields: id, title, sector, track, description, skills[].
- **Skill** — normalized unit. Fields: unique_id, title, type (TSC | CCS).
- **RoleSkill** — link: role_id -> skill unique_id (+ proficiency level if used).

## Join keys
- Dataset role rows -> skills (raw, per-sector strings).
- Raw skill -> unique_id via the TSC->Unique mapping file.
- unique_id -> canonical title / type via the Unique Skills List.

## Derived structure
- role_skillset[role_id] = set(unique_id)   # the normalized skill set per role

## Similarity / transfer score
For a selected role S and a candidate target role T:
- shared   = role_skillset[S] INTERSECT role_skillset[T]
- missing  = role_skillset[T] MINUS role_skillset[S]
- transfer = len(shared) / len(role_skillset[T])      # "% of target skills shared"

`transfer` is the headline metric (e.g. 10 shared of 14 target skills = 71%).
Rank adjacent roles by `transfer` descending = easiest pivots first.

### Optional weighting (powers the actionability feature)
- Weight skills by inverse document frequency across all roles: a rarer skill is more
  distinctive, so a shared rare skill should count for more than a shared common one.
- Rank *missing* skills by frequency (more common across roles = more transferable =
  "learn first"). This ranking drives the "actionable pathway" UI.

## Pipeline (build order)
1. Load the 3 files with pandas (inspect tabs/columns before coding — they are
   multi-tab workbooks).
2. Build the raw role -> skill table from the dataset.
3. Map every raw skill to its Unique Skill ID via the mapping file; attach canonical
   title / type from the Unique Skills List. Log any unmapped skills.
4. Collapse to role_skillset[role_id] = set(unique_id).
5. Precompute pairwise overlap, or compute on demand per selected role.
6. Serve via FastAPI endpoints (see docs/judging-rubric.md for the response shape).
