"""Settings shared by the backend scripts."""

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent

# Where snapshot_ais.py leaves tanker positions for the local FastAPI server.
CACHE_DIR = os.getenv("CACHE_DIR", str(BACKEND_DIR / "cache"))
os.makedirs(CACHE_DIR, exist_ok=True)

# Yahoo Finance tickers the forecast is built from. The first two are the crudes
# it forecasts; the others are inputs.
CRUDES = {"wti": "CL=F", "brent": "BZ=F"}
OTHER_MARKETS = {"gold": "GC=F", "dollar": "DX-Y.NYB", "stocks": "^GSPC"}

# All in trading days: 5 are a week, 250 a year.
HISTORY_YEARS = 8
HORIZON = 5  # how far ahead the forecast goes
TRAIN_DAYS = 1250  # what a model learns from: the latest five years
TEST_DAYS = 500  # what it is tested on: the latest two years
REFIT_DAYS = 21  # during the test, train again every month

# A model is published only if a gain over "the price stays the same" as large as
# the one in its test would come up by luck less often than this.
MAX_LUCK = 0.05

# How often the price should end up inside the range shown around the forecast.
RANGE_SHARE = 0.8

# The site compares forecast and actual price for the last six months.
PAST_DAYS = 126
