"""
News job (run by .github/workflows/news.yml). Needs only Python itself.

    <out>/news.json   events of the last week in the wars that matter for oil
    <out>/odds.json   how likely people think the next steps are

If one source fails, its file isn't written and the site keeps the earlier one.

Usage:  python snapshot_news.py --out ../data-out
"""

import argparse
import json
import sys
from pathlib import Path

from conflict_news import fetch_news
from odds import fetch_odds

FILES = {"news.json": fetch_news, "odds.json": fetch_odds}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--out", required=True, type=Path, help="Directory for the JSON files")
    out = parser.parse_args().out
    out.mkdir(parents=True, exist_ok=True)

    written = 0
    for name, fetch in FILES.items():
        try:
            content = fetch()
        except Exception as exc:
            print(f"::warning::No new {name}: {exc}")
            continue
        (out / name).write_text(json.dumps(content, ensure_ascii=False, separators=(",", ":"), allow_nan=False))
        print(f"[NEWS] Wrote {out / name}")
        written += 1
    if not written:
        sys.exit("[NEWS] Nothing could be loaded")


if __name__ == "__main__":
    main()
