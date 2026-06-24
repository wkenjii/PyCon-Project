from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from .models import (
    AssessmentSummary,
    LiveDemand,
    PriorityMissingSkill,
    Recommendation,
    RecommendationResponse,
    RoleDetail,
    RoleSummary,
    SelfAssessmentRecommendationResponse,
    Skill,
)


DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "roles.generated.json"
DEMAND_PATH = Path(__file__).resolve().parents[1] / "data" / "demand_cache.json"


def _norm(value: str) -> str:
    return " ".join(value.lower().strip().split())


def _load_demand_cache() -> dict[str, dict[str, Any]]:
    if not DEMAND_PATH.exists():
        return {}

    with DEMAND_PATH.open("r", encoding="utf-8") as handle:
        payload = json.load(handle)

    if not isinstance(payload, dict):
        return {}

    return {
        str(title): data
        for title, data in payload.items()
        if isinstance(data, dict)
    }


DEMAND_CACHE = _load_demand_cache()


class RoleRepository:
    def __init__(self, roles: list[dict[str, Any]]) -> None:
        self._roles = roles
        self._by_id = {role["id"]: role for role in roles}
        self._skill_sets = {
            role["id"]: {_norm(skill["title"]) for skill in role["skills"]}
            for role in roles
        }
        self._skill_lookup = {
            role["id"]: {_norm(skill["title"]): skill["title"] for skill in role["skills"]}
            for role in roles
        }
        self._skill_frequencies: dict[str, int] = {}
        for skill_set in self._skill_sets.values():
            for skill in skill_set:
                self._skill_frequencies[skill] = self._skill_frequencies.get(skill, 0) + 1

    def search_roles(self, query: str = "", limit: int = 25) -> list[RoleSummary]:
        query_norm = _norm(query)

        def rank(role: dict[str, Any]) -> tuple[int, str]:
            label = _norm(f"{role['title']} {role['sector']} {role['track']}")
            if not query_norm:
                return (0, role["title"])
            if _norm(role["title"]) == query_norm:
                return (0, role["title"])
            if _norm(role["title"]).startswith(query_norm):
                return (1, role["title"])
            if query_norm in label:
                return (2, role["title"])
            return (3, role["title"])

        matches = [
            role
            for role in self._roles
            if not query_norm
            or query_norm in _norm(f"{role['title']} {role['sector']} {role['track']}")
        ]
        matches.sort(key=rank)
        return [self._summary(role) for role in matches[:limit]]

    def get_role(self, role_id: str) -> RoleDetail | None:
        role = self._by_id.get(role_id)
        if role is None:
            return None
        return self._detail(role)

    def recommendations(self, role_id: str, limit: int = 8) -> RecommendationResponse | None:
        source = self._by_id.get(role_id)
        if source is None:
            return None

        source_skills = self._skill_sets[role_id]
        if not source_skills:
            return RecommendationResponse(source_role=self._detail(source), recommendations=[])

        return RecommendationResponse(
            source_role=self._detail(source),
            recommendations=self._build_recommendations(
                source_role_id=role_id,
                user_skills=source_skills,
                limit=limit,
            ),
        )

    def self_assessment_recommendations(
        self,
        source_role_id: str,
        confirmed_skills: list[str],
        custom_skills: list[str],
        limit: int = 8,
    ) -> SelfAssessmentRecommendationResponse | None:
        source = self._by_id.get(source_role_id)
        if source is None:
            return None

        source_skill_lookup = self._skill_lookup[source_role_id]
        cleaned_confirmed = self._clean_skill_titles(confirmed_skills)
        cleaned_custom = self._clean_skill_titles(custom_skills)
        user_skills = {
            _norm(skill)
            for skill in [*cleaned_confirmed, *cleaned_custom]
            if _norm(skill)
        }
        canonical_confirmed = [
            source_skill_lookup.get(_norm(skill), skill)
            for skill in cleaned_confirmed
            if _norm(skill) in user_skills
        ]

        return SelfAssessmentRecommendationResponse(
            source_role=self._detail(source),
            assessment=AssessmentSummary(
                confirmed_skills=canonical_confirmed,
                custom_skills=cleaned_custom,
                assessed_skill_count=len(user_skills),
                source_role_skill_count=len(self._skill_sets[source_role_id]),
            ),
            recommendations=self._build_recommendations(
                source_role_id=source_role_id,
                user_skills=user_skills,
                limit=limit,
            ),
        )

    def _build_recommendations(
        self,
        source_role_id: str,
        user_skills: set[str],
        limit: int,
    ) -> list[Recommendation]:
        recommendations: list[Recommendation] = []
        for candidate in self._roles:
            candidate_id = candidate["id"]
            if candidate_id == source_role_id:
                continue

            candidate_skills = self._skill_sets[candidate_id]
            shared = user_skills & candidate_skills
            if not shared:
                continue

            missing = candidate_skills - user_skills
            union = user_skills | candidate_skills
            score = len(shared) / len(union)
            match_percent = round((len(shared) / len(candidate_skills)) * 100)
            shared_titles = sorted(self._skill_lookup[candidate_id][skill] for skill in shared)
            ranked_missing = self._rank_missing_skills(candidate_id, missing)

            recommendations.append(
                Recommendation(
                    role=self._summary(candidate),
                    score=round(score, 4),
                    match_percent=match_percent,
                    shared_skill_count=len(shared_titles),
                    missing_skill_count=len(ranked_missing),
                    shared_skills=shared_titles,
                    missing_skills=[skill.title for skill in ranked_missing],
                    priority_missing_skills=ranked_missing[:3],
                    other_missing_skills=[skill.title for skill in ranked_missing[3:]],
                    live_demand=self._live_demand(candidate["title"]),
                )
            )

        recommendations.sort(
            key=lambda item: (
                -item.match_percent,
                -item.shared_skill_count,
                -item.score,
                item.missing_skill_count,
                item.role.title.lower(),
            )
        )
        return recommendations[:limit]

    @staticmethod
    def _clean_skill_titles(skills: list[str]) -> list[str]:
        cleaned: list[str] = []
        seen: set[str] = set()
        for skill in skills:
            title = " ".join(str(skill).strip().split())
            normalized = _norm(title)
            if not title or normalized in seen:
                continue
            cleaned.append(title)
            seen.add(normalized)
        return cleaned

    def _rank_missing_skills(
        self,
        candidate_id: str,
        missing_skills: set[str],
    ) -> list[PriorityMissingSkill]:
        ranked = sorted(
            missing_skills,
            key=lambda skill: (
                -self._skill_frequencies.get(skill, 0),
                self._skill_lookup[candidate_id][skill].lower(),
            ),
        )

        return [
            PriorityMissingSkill(
                title=self._skill_lookup[candidate_id][skill],
                frequency=self._skill_frequencies.get(skill, 0),
                reason=self._priority_reason(skill),
            )
            for skill in ranked
        ]

    def _priority_reason(self, skill: str) -> str:
        frequency = self._skill_frequencies.get(skill, 0)
        role_label = "role" if frequency == 1 else "roles"
        return (
            f"Appears in {frequency} {role_label} across the dataset, "
            "so it is a more transferable gap to close first."
        )

    @staticmethod
    def _live_demand(role_title: str) -> LiveDemand | None:
        demand = DEMAND_CACHE.get(role_title)
        if demand is None:
            return None

        openings = demand.get("openings")
        fetched_at = demand.get("fetched_at")
        if not isinstance(openings, int) or not isinstance(fetched_at, str):
            return None

        return LiveDemand(openings=openings, fetched_at=fetched_at)

    @staticmethod
    def _summary(role: dict[str, Any]) -> RoleSummary:
        return RoleSummary(
            id=role["id"],
            title=role["title"],
            sector=role["sector"],
            track=role["track"],
            skill_count=len(role["skills"]),
        )

    @staticmethod
    def _detail(role: dict[str, Any]) -> RoleDetail:
        return RoleDetail(
            id=role["id"],
            title=role["title"],
            sector=role["sector"],
            track=role["track"],
            skill_count=len(role["skills"]),
            description=role.get("description"),
            performance_expectation=role.get("performance_expectation"),
            skills=[Skill(**skill) for skill in role["skills"]],
        )


@lru_cache(maxsize=1)
def get_repository() -> RoleRepository:
    if not DATA_PATH.exists():
        raise RuntimeError(
            "Dataset cache is missing. Run: .venv/bin/python backend/scripts/build_dataset.py"
        )

    with DATA_PATH.open("r", encoding="utf-8") as handle:
        payload = json.load(handle)
    return RoleRepository(payload["roles"])
