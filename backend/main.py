"""
Local API for `npm run dev`: the same data the scheduled jobs publish, computed
on request. The deployed site doesn't use it; it reads the published files.

  GET /forecasts     what forecasting.py builds: forecast, accuracy, past forecasts
  GET /seasonality   price moves per calendar month
  GET /inventories   US crude inventories against their five-year range
  GET /market/...    live prices and tanker positions (market.py)
  GET /health

Run with: python -m uvicorn main:app --port 8000 --reload
"""

import threading

from fastapi import FastAPI, HTTPException

from data_ingestion import fetch_trading_days
from forecasting import build_files
from inventories import fetch_inventories
from market import cached, router as market_router

HOUR = 3600

app = FastAPI(title="CrudeIQ API")
app.include_router(market_router)

# Building a forecast takes several seconds. Requests that arrive in the
# meantime wait for it instead of starting their own.
_building = threading.Lock()


def _forecast_file(name: str) -> dict:
    try:
        with _building:
            return cached("forecast", HOUR, lambda: build_files(fetch_trading_days(), runs=[]))[name]
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"No forecast: {exc}")


@app.get("/forecasts")
def forecasts():
    return _forecast_file("forecasts.json")


@app.get("/seasonality")
def seasonality():
    return _forecast_file("seasonality.json")


@app.get("/inventories")
def inventories():
    try:
        return cached("inventories", HOUR, fetch_inventories)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"No inventories: {exc}")


@app.get("/health")
def health():
    return {"status": "healthy"}
