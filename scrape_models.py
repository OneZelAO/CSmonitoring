#!/usr/bin/env python3
"""Incremental GameBanana CS 1.6 weapon model scraper.

Fetches mod metadata and screenshot URLs from GameBanana API v11 for 5 CS 1.6
weapon categories (Deagle, M4A1, USP, AK-47, C4) and merges new entries into
public/models_<category>.json without re-processing already stored IDs.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import requests

API_INDEX_URL = "https://gamebanana.com/apiv11/Mod/Index"

CATEGORIES: dict[str, dict[str, Any]] = {
    "deagle": {"id": 8317, "label": "Desert Eagle"},
    "m4a1": {"id": 8325, "label": "M4A1"},
    "usp": {"id": 8334, "label": "USP"},
    "ak47": {"id": 8324, "label": "AK-47"},
    "c4": {"id": 8363, "label": "C4"},
}

HEADERS = {
    "User-Agent": "cs16-monitoring-models-fetcher/1.0",
    "Accept": "application/json",
}


def extract_images(record: dict[str, Any]) -> list[str]:
    """Extract ordered screenshot URLs from a GameBanana record's preview media."""
    media = record.get("_aPreviewMedia") or {}
    images_raw = media.get("_aImages") or []
    urls: list[str] = []
    for img in images_raw:
        base = (img.get("_sBaseUrl") or "").rstrip("/")
        filename = img.get("_sFile530") or img.get("_sFile") or img.get("_sFile220")
        if base and filename:
            urls.append(f"{base}/{filename}")
    return urls


def load_existing(path: Path) -> list[dict[str, Any]]:
    """Load existing model entries from disk, returning an empty list if missing."""
    if not path.exists():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except (OSError, json.JSONDecodeError):
        return []


def fetch_category(
    session: requests.Session,
    category_key: str,
    category_id: int,
    output_dir: Path,
    target_new: int,
    max_pages: int = 5,
) -> tuple[int, int]:
    """Incrementally fetch models for one category and write updated JSON.

    Returns (added_count, total_count).
    """
    out_path = output_dir / f"models_{category_key}.json"
    existing = load_existing(out_path)
    seen_ids = {item["id"] for item in existing if isinstance(item, dict) and "id" in item}

    added: list[dict[str, Any]] = []
    for page in range(1, max_pages + 1):
        if len(added) >= target_new:
            break
        params = {
            "_nPage": page,
            "_nPerpage": 25,
            "_aFilters[Generic_Category]": category_id,
        }
        resp = session.get(API_INDEX_URL, params=params, timeout=20)
        resp.raise_for_status()
        records = resp.json().get("_aRecords") or []
        if not records:
            break

        for rec in records:
            row_id = rec.get("_idRow")
            if not row_id or row_id in seen_ids:
                continue
            images = extract_images(rec)
            if not images:
                continue
            submitter = rec.get("_aSubmitter") or {}
            entry = {
                "id": row_id,
                "title": (rec.get("_sName") or "").strip(),
                "category": category_key,
                "images": images,
                "sourceUrl": rec.get("_sProfileUrl") or f"https://gamebanana.com/mods/{row_id}",
                "author": (submitter.get("_sName") or "Unknown").strip(),
            }
            seen_ids.add(row_id)
            added.append(entry)
            if len(added) >= target_new:
                break

    merged = added + existing if existing else added
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(merged, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return len(added), len(merged)


def main() -> None:
    parser = argparse.ArgumentParser(description="Incrementally fetch CS 1.6 models from GameBanana.")
    parser.add_argument("--limit", type=int, default=12, help="Max new models per category per run.")
    parser.add_argument("--out-dir", type=Path, default=Path("public"), help="Output directory for JSON files.")
    args = parser.parse_args()

    with requests.Session() as session:
        session.headers.update(HEADERS)
        for key, meta in CATEGORIES.items():
            added_count, total_count = fetch_category(
                session=session,
                category_key=key,
                category_id=meta["id"],
                output_dir=args.out_dir,
                target_new=args.limit,
            )
            print(f"[{key}] +{added_count} new (total: {total_count}) -> {args.out_dir / f'models_{key}.json'}")


if __name__ == "__main__":
    main()
