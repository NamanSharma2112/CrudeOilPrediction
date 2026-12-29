"""
Live market data endpoints (Yahoo Finance via yfinance).

  GET /market/quotes          — latest price, day change and a 30-day sparkline
                                for crude benchmarks and related markets
  GET /market/tankers         — latest AIS tanker snapshot (snapshot_ais.py)
  GET /market/history?range=  — daily closes for WTI, Brent, DXY, gold, S&P 500,
                                natural gas (1M | 3M | 6M | 1Y | 5Y)

Responses are cached in memory for a short time so the dashboard can poll
every 60 s without hammering Yahoo.
"""

import json
import math
import os
import threading
import time
from datetime import datetime, timezone

import pandas as pd
from fastapi import APIRouter, HTTPException, Query

from yahoo import fetch_daily_bars

router = APIRouter(prefix="/market", tags=["market"])

# key -> (ticker, display name, unit). Keep in step with app/libs/yahoo.ts.
INSTRUMENTS = {
    "wti": ("CL=F", "WTI Crude", "$/bbl"),
    "brent": ("BZ=F", "Brent Crude", "$/bbl"),
    "natgas": ("NG=F", "Natural Gas", "$/MMBtu"),
    "heating_oil": ("HO=F", "Heating Oil", "$/gal"),
    "gasoline": ("RB=F", "RBOB Gasoline", "$/gal"),
    "dxy": ("DX-Y.NYB", "US Dollar Index", "index"),
    "gold": ("GC=F", "Gold", "$/oz"),
    "spx": ("^GSPC", "S&P 500", "index"),
    # The swing over a year that options on US oil are priced for.
    "ovx": ("^OVX", "Oil Volatility Index", "%"),
}

RANGE_TO_PERIOD = {"1M": "1mo", "3M": "3mo", "6M": "6mo", "1Y": "1y", "5Y": "5y"}

QUOTES_TTL = 60  # seconds
HISTORY_TTL = 300

_cache: dict[str, tuple[float, object]] = {}
_lock = threading.Lock()


def cached(key: str, ttl: int, fn):
    now = time.time()
    with _lock:
        hit = _cache.get(key)
        if hit and now - hit[0] < ttl:
            return hit[1]
    value = fn()
    with _lock:
        _cache[key] = (now, value)
    return value


def _clean(v) -> float | None:
    if v is None:
        return None
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(f) or math.isinf(f) else round(f, 4)


def _build_quotes() -> dict:
    quotes = []
    for key, (ticker, name, unit) in INSTRUMENTS.items():
        bars, latest = fetch_daily_bars(ticker, period="3mo")
        price = latest["regularMarketPrice"]
        # Yahoo's own day change compares prices of the same futures contract.
        # Comparing the last two closes here would show a false move whenever
        # the price switches to the next contract.
        change_pct = latest.get("regularMarketChangePercent")
        change = None if change_pct is None else price - price / (1 + change_pct / 100)
        quotes.append(
            {
                "key": key,
                "ticker": ticker,
                "name": name,
                "unit": unit,
                "price": _clean(price),
                "change": _clean(change),
                "change_pct": _clean(change_pct),
                "as_of": latest["regularMarketTime"].isoformat(),
                "spark": [
                    {"date": d.strftime("%Y-%m-%d"), "value": _clean(v)}
                    for d, v in bars["Close"].dropna().tail(30).items()
                ],
            }
        )
    return {"quotes": quotes, "fetched_at": datetime.now(timezone.utc).isoformat()}


def _build_history(range_key: str) -> dict:
    period = RANGE_TO_PERIOD[range_key]
    closes = {
        key: fetch_daily_bars(ticker, period=period)[0]["Close"]
        for key, (ticker, _, _) in INSTRUMENTS.items()
    }
    df = pd.DataFrame(closes).sort_index().ffill().dropna(subset=["wti", "brent"])
    rows = []
    for d, r in df.iterrows():
        row = {"date": d.strftime("%Y-%m-%d")}
        for col in df.columns:
            row[col] = _clean(r[col])
        row["spread"] = _clean(row["brent"] - row["wti"])
        rows.append(row)
    return {"range": range_key, "rows": rows, "fetched_at": datetime.now(timezone.utc).isoformat()}


@router.get("/quotes")
def market_quotes():
    try:
        return cached("quotes", QUOTES_TTL, _build_quotes)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Market data error: {exc}")


@router.get("/history")
def market_history(range: str = Query("1Y", pattern="^(1M|3M|6M|1Y|5Y)$")):
    try:
        return cached(f"history:{range}", HISTORY_TTL, lambda: _build_history(range))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Market data error: {exc}")


@router.get("/tankers")
def market_tankers():
    """Serve the last AIS snapshot written by snapshot_ais.py, if there is one."""
    from config import CACHE_DIR

    path = os.path.join(CACHE_DIR, "tankers.json")
    if not os.path.exists(path):
        raise HTTPException(
            status_code=404,
            detail="No AIS snapshot yet. Set AISSTREAM_API_KEY and run snapshot_ais.py.",
        )
    with open(path) as f:
        return json.load(f)
