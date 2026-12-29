"""
Daily forecast job (run by .github/workflows/forecast.yml).

Downloads prices, tests and trains the models, and writes what the site reads:

    <out>/forecasts.json     forecast, accuracy and past forecasts of both crudes
    <out>/seasonality.json   price moves per calendar month
    <out>/inventories.json   US crude inventories against their five-year range
    <out>/straits.json       tankers passing the straits that oil travels through

<out>/forecast-history.jsonl holds the forecasts published before, if it exists.

Usage:  python predict_batch.py --out ../data-out
"""

import argparse
import json
from pathlib import Path

from data_ingestion import fetch_trading_days
from forecasting import build_files
from inventories import fetch_inventories
from straits import fetch_straits


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--out", required=True, type=Path, help="Directory for the JSON files")
    out = parser.parse_args().out
    out.mkdir(parents=True, exist_ok=True)

    history = out / "forecast-history.jsonl"
    runs = [json.loads(line) for line in history.open()] if history.exists() else []
    files = build_files(fetch_trading_days(), runs)
    for crude, forecast in files["forecasts.json"]["forecasts"].items():
        accuracy = files["forecasts.json"]["accuracy"][crude]
        errors = ", ".join(f"{model['name']} {model['error_pct']}%" for model in accuracy["models"])
        print(f"[FORECAST] {crude}: {forecast['base_price']} on {forecast['base_date']}, "
              f"{forecast['lower'][-1]} to {forecast['upper'][-1]} on {forecast['dates'][-1]}")
        print(f"[FORECAST] {crude}: average error {errors}. "
              f"Model published: {accuracy['published']} (luck {accuracy['luck']:.1%})")

    # A new forecast matters more: without a new version of these the site keeps the old one.
    for name, fetch in {"inventories.json": fetch_inventories, "straits.json": fetch_straits}.items():
        try:
            files[name] = fetch()
        except Exception as exc:
            print(f"::warning::No new {name}: {exc}")

    for name, content in files.items():
        (out / name).write_text(json.dumps(content, separators=(",", ":"), allow_nan=False))
        print(f"[FORECAST] Wrote {out / name}")


if __name__ == "__main__":
    main()
