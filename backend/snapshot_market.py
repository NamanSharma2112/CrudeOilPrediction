"""
Market snapshot job (run by .github/workflows/market.yml).

Writes the same JSON the live /market endpoints return. The deployed dashboard
serves these files when it can't get live prices from Yahoo Finance:

    <out>/market.json            — quotes for every instrument
    <out>/history-<RANGE>.json   — daily closes for 1M, 3M, 6M, 1Y, 5Y

If any instrument can't be downloaded the job fails and publishes nothing, so
the last complete snapshot stays in place.

Only needs yfinance, pandas and fastapi (no TensorFlow).
Usage:  python snapshot_market.py --out ../data-out
"""

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from market import RANGE_TO_PERIOD, _build_history, _build_quotes


def _write(out: str, name: str, payload: dict) -> None:
    payload = {**payload, "source": "snapshot"}
    path = os.path.join(out, name)
    with open(path, "w") as f:
        json.dump(payload, f, separators=(",", ":"))
    print(f"[SNAPSHOT] Wrote {path}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--out", required=True, help="Directory to write the JSON files into")
    args = parser.parse_args()
    os.makedirs(args.out, exist_ok=True)

    _write(args.out, "market.json", _build_quotes())
    for range_key in RANGE_TO_PERIOD:
        _write(args.out, f"history-{range_key}.json", _build_history(range_key))


if __name__ == "__main__":
    main()
