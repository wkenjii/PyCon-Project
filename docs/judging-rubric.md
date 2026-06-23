# SkillBridge — Judging Rubric & Explainability Contract

## Hackathon judging (PyCon SG 2026)
Scoring is split **50% process / 50% product**.

### Process (50%)
- Human-AI and human-human collaboration are central.
- Submitting interaction logs is **mandatory**. Keep Codex transcripts and write real
  git commit messages from commit #1 — both serve as the process record.

### Product (50%)
- Relevance to the Job & Skills track.
- Technical execution.
- Transparent, explainable data use.
- A user experience that guides people to clear next steps.

## What good products do (from the hackathon page)
1. **Explain why recommendations are shown using dataset logic.**
2. **Offer actionable pathways instead of overwhelming skill sets.**

## How SkillBridge satisfies each
| Criterion | Requirement in SkillBridge |
|---|---|
| Explain why (dataset logic) | Show the transfer score AND the counts behind it, plus the explicit shared / missing skill lists. Never a bare number. |
| Actionable pathways | Rank missing skills; surface a "learn these first" next step; do not dump a flat skill cloud. |
| Clear next steps | Each gap resolves to a concrete first action, not just a label. |
| Technical execution | Normalized skill matching, clean API contract, no broken states. |

## Explainability contract (API)
Every recommendation endpoint returns reasoning, not just a result. Minimum shape:

```json
{
  "target_role": "Director of Photography (Specialty Camera Operation)",
  "transfer_score": 0.71,
  "shared_count": 10,
  "target_total": 14,
  "shared_skills": ["Camera Operations", "Aerial Camera Operations"],
  "missing_skills_ranked": [
    {"skill": "Project Management", "priority": "high", "reason": "common across many roles"},
    {"skill": "Visual Style Development", "priority": "medium", "reason": "moderately transferable"}
  ]
}
```

## Frontend rules
- Shared skills rendered distinctly (e.g. green); missing distinctly (e.g. amber).
- The transfer score is the visual anchor and states its basis
  ("10 of 14 skills this role needs, you already have").
- Missing skills are ranked, with a clearly marked first step.
- Never render a flat, equal-weight skill cloud.
