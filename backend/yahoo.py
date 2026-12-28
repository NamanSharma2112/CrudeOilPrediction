"""
Daily prices from Yahoo Finance, one ticker at a time.

yf.download() fetches tickers in parallel threads that share one small cache
file. When two of them write to it at once, one fails with "database is locked"
and its ticker is silently missing from the result. So every download goes
through here instead: one by one, retried, and an error if it still fails.
"""

import time

import pandas as pd
import yfinance as yf

ATTEMPTS = 3

# Raise the real error instead of logging it and returning an empty table.
yf.config.debug.hide_exceptions = False


def fetch_daily_bars(ticker: str, **dates) -> tuple[pd.DataFrame, dict]:
    """
    Daily open/high/low/close/volume by trading date, plus Yahoo's details about
    the latest price. `dates` is either period="3mo" or start="2024-01-31".
    """
    for attempt in range(1, ATTEMPTS + 1):
        try:
            source = yf.Ticker(ticker)
            bars = source.history(interval="1d", auto_adjust=False, actions=False, **dates)
            if bars.empty:
                raise ValueError("no prices returned")
            bars.index = bars.index.tz_localize(None).normalize()
            return bars, source.history_metadata
        except Exception as exc:
            print(f"[YAHOO] {ticker} attempt {attempt}/{ATTEMPTS} failed: {exc}")
            if attempt == ATTEMPTS:
                raise RuntimeError(f"Yahoo Finance has no prices for {ticker}: {exc}") from exc
            time.sleep(2**attempt)
