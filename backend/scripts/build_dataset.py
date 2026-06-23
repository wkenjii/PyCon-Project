from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

import pandas as pd


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "jobsandskills-skillsfuture-skills-framework-dataset.xlsx"
OUTPUT = ROOT / "backend" / "data" / "roles.generated.json"


def clean(value: Any) -> str | None:
    if pd.isna(value):
        return None
    text = str(value).strip()
    return text or None


def role_id(sector: str, track: str, title: str) -> str:
    raw = f"{sector}|{track}|{title}"
    digest = hashlib.sha1(raw.encode("utf-8")).hexdigest()[:12]
    return f"role-{digest}"


def main() -> None:
    if not SOURCE.exists():
        raise FileNotFoundError(f"Missing source workbook: {SOURCE}")

    mappings = pd.read_excel(SOURCE, sheet_name="Job Role_TCS_CCS").fillna("")
    descriptions = pd.read_excel(SOURCE, sheet_name="Job Role_Description").fillna("")

    description_lookup: dict[tuple[str, str, str], dict[str, str | None]] = {}
    for _, row in descriptions.iterrows():
        key = (
            str(row["Sector"]).strip(),
            str(row["Track"]).strip(),
            str(row["Job Role"]).strip(),
        )
        description_lookup.setdefault(
            key,
            {
                "description": clean(row["Job Role Description"]),
                "performance_expectation": clean(row["Performance Expectation"]),
            },
        )

    roles: list[dict[str, Any]] = []
    grouped = mappings.groupby(["Sector", "Track", "Job Role"], sort=True)
    for (sector, track, title), group in grouped:
        sector = str(sector).strip()
        track = str(track).strip()
        title = str(title).strip()
        seen_skill_titles: set[str] = set()
        skills: list[dict[str, str | None]] = []

        for _, row in group.sort_values(["TSC_CCS Title", "Proficiency Level"]).iterrows():
            skill_title = clean(row["TSC_CCS Title"])
            if not skill_title:
                continue
            normalized = " ".join(skill_title.lower().split())
            if normalized in seen_skill_titles:
                continue
            seen_skill_titles.add(normalized)
            skills.append(
                {
                    "title": skill_title,
                    "type": clean(row["TSC_CCS Type"]),
                    "proficiency_level": clean(row["Proficiency Level"]),
                    "code": clean(row["TSC_CCS Code"]),
                }
            )

        info = description_lookup.get((sector, track, title), {})
        roles.append(
            {
                "id": role_id(sector, track, title),
                "sector": sector,
                "track": track,
                "title": title,
                "description": info.get("description"),
                "performance_expectation": info.get("performance_expectation"),
                "skills": skills,
            }
        )

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("w", encoding="utf-8") as handle:
        json.dump({"source": SOURCE.name, "role_count": len(roles), "roles": roles}, handle)

    skill_count = len({skill["title"] for role in roles for skill in role["skills"]})
    print(f"Wrote {len(roles)} roles and {skill_count} unique skill titles to {OUTPUT}")


if __name__ == "__main__":
    main()

