from __future__ import annotations

import argparse
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from apify_client import ApifyClient


ROOT = Path(__file__).resolve().parents[2]
ROLES_PATH = ROOT / "backend" / "data" / "roles.generated.json"
OUTPUT_PATH = ROOT / "backend" / "data" / "demand_cache.json"
DEFAULT_ACTOR = "misceres~indeed-scraper"
DEFAULT_LOCATION = "Singapore"
DEFAULT_MAX_ITEMS = 50
DEFAULT_SMOKE_ROLE = "Account Operations Analyst"


def load_role_titles() -> list[str]:
    if not ROLES_PATH.exists():
        raise FileNotFoundError(
            f"Missing roles cache: {ROLES_PATH}. "
            "Run backend/scripts/build_dataset.py first."
        )

    with ROLES_PATH.open("r", encoding="utf-8") as handle:
        payload = json.load(handle)

    titles: list[str] = []
    seen: set[str] = set()
    for role in payload.get("roles", []):
        title = str(role.get("title", "")).strip()
        key = " ".join(title.lower().split())
        if not title or key in seen:
            continue
        titles.append(title)
        seen.add(key)
    return titles


def choose_smoke_role(titles: list[str], requested_title: str | None) -> str:
    if requested_title:
        return requested_title
    if DEFAULT_SMOKE_ROLE in titles:
        return DEFAULT_SMOKE_ROLE
    if not titles:
        raise RuntimeError("No role titles found in roles cache.")
    return titles[0]


def build_run_input(role_title: str, location: str, max_items: int) -> dict[str, Any]:
    return {
        "position": role_title,
        "location": location,
        "country": "SG",
        "maxItems": max_items,
    }


def fetch_items(
    client: ApifyClient,
    actor_id: str,
    run_input: dict[str, Any],
) -> list[dict[str, Any]]:
    run = client.actor(actor_id).call(run_input=run_input, logger=None)
    if run is None:
        raise RuntimeError("Actor run did not finish before the client returned.")

    default_dataset_id = (
        run["defaultDatasetId"] if isinstance(run, dict) else run.default_dataset_id
    )
    if not default_dataset_id:
        raise RuntimeError("Actor run finished without a default dataset id.")

    items = client.dataset(default_dataset_id).list_items().items
    return [item for item in items if isinstance(item, dict)]


def first_string(value: Any) -> str | None:
    if isinstance(value, str) and value.strip():
        return value.strip()
    return None


def job_url(item: dict[str, Any]) -> str | None:
    for key in (
        "url",
        "jobUrl",
        "job_url",
        "link",
        "jobLink",
        "job_link",
        "applyUrl",
        "apply_url",
    ):
        url = first_string(item.get(key))
        if url:
            return url

    for nested_key in ("job", "posting", "result"):
        nested = item.get(nested_key)
        if isinstance(nested, dict):
            url = job_url(nested)
            if url:
                return url
    return None


def count_openings(items: list[dict[str, Any]]) -> int:
    urls = {url for item in items if (url := job_url(item))}
    if urls:
        return len(urls)
    return len(items)


def smoke_test(
    client: ApifyClient,
    actor_id: str,
    role_title: str,
    location: str,
    max_items: int,
) -> None:
    run_input = build_run_input(role_title, location, max_items)

    print("SMOKE TEST ROLE")
    print(role_title)
    print()
    print("RAW RUN INPUT")
    print(json.dumps(run_input, indent=2, sort_keys=True))
    print()

    items = fetch_items(client=client, actor_id=actor_id, run_input=run_input)

    print(f"RETURNED ITEMS: {len(items)}")
    print()
    print("FIRST RETURNED ITEM")
    if items:
        print(json.dumps(items[0], indent=2, ensure_ascii=False, sort_keys=True))
    else:
        print("null")


def write_cache(cache: dict[str, dict[str, Any]]) -> None:
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_PATH.open("w", encoding="utf-8") as handle:
        json.dump(cache, handle, indent=2, ensure_ascii=False, sort_keys=True)
        handle.write("\n")


def print_summary(rows: list[tuple[str, int | None, str]]) -> None:
    role_width = min(
        max([len("role title"), *(len(role) for role, _, _ in rows)], default=10),
        72,
    )
    print()
    print(f"{'role title':<{role_width}} | openings | status")
    print(f"{'-' * role_width}-|----------|--------")
    for role, openings, status in rows:
        label = role if len(role) <= role_width else f"{role[: role_width - 1]}…"
        opening_text = "-" if openings is None else str(openings)
        print(f"{label:<{role_width}} | {opening_text:>8} | {status}")


def run_batch(
    client: ApifyClient,
    actor_id: str,
    titles: list[str],
    location: str,
    max_items: int,
    limit: int | None,
) -> None:
    selected_titles = titles[:limit] if limit else titles
    cache: dict[str, dict[str, Any]] = {}
    rows: list[tuple[str, int | None, str]] = []

    for title in selected_titles:
        run_input = build_run_input(title, location, max_items)
        try:
            items = fetch_items(client=client, actor_id=actor_id, run_input=run_input)
            openings = count_openings(items)
            cache[title] = {
                "openings": openings,
                "fetched_at": datetime.now(timezone.utc).isoformat(),
            }
            rows.append((title, openings, "ok"))
        except Exception as exc:  # noqa: BLE001 - batch should continue per role.
            print(f"ERROR: {title}: {exc}")
            rows.append((title, None, "error"))

    write_cache(cache)
    print_summary(rows)
    print()
    print(f"Wrote {len(cache)} role demand entries to {OUTPUT_PATH}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Fetch cached job-demand counts from Apify for SkillsFuture roles.",
    )
    parser.add_argument(
        "--mode",
        choices=("smoke", "batch"),
        default="smoke",
        help="Smoke mode prints one actor input and one result item, then stops.",
    )
    parser.add_argument(
        "--role-title",
        help="Role title to use for smoke mode. Defaults to a representative role.",
    )
    parser.add_argument("--location", default=DEFAULT_LOCATION)
    parser.add_argument("--max-items", type=int, default=DEFAULT_MAX_ITEMS)
    parser.add_argument(
        "--limit",
        type=int,
        help="Optional number of role titles to process in batch mode.",
    )
    parser.add_argument(
        "--yes-confirm-smoke-output",
        action="store_true",
        help="Required for batch mode after the smoke output shape is confirmed.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    actor_id = os.environ.get("APIFY_ACTOR", DEFAULT_ACTOR)
    try:
        token = os.environ["APIFY_TOKEN"]
    except KeyError as exc:
        raise SystemExit(
            "APIFY_TOKEN is required. Set it in your shell before running this script."
        ) from exc

    client = ApifyClient(token)
    titles = load_role_titles()

    if args.mode == "smoke":
        smoke_test(
            client=client,
            actor_id=actor_id,
            role_title=choose_smoke_role(titles, args.role_title),
            location=args.location,
            max_items=args.max_items,
        )
        return

    if not args.yes_confirm_smoke_output:
        raise SystemExit(
            "Batch mode is blocked until smoke output is confirmed. "
            "Re-run with --yes-confirm-smoke-output after confirmation."
        )

    run_batch(
        client=client,
        actor_id=actor_id,
        titles=titles,
        location=args.location,
        max_items=args.max_items,
        limit=args.limit,
    )


if __name__ == "__main__":
    main()
