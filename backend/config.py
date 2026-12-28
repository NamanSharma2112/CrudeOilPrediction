"""
Centralized configuration for the Crude Oil Prediction backend.
Loads API keys from .env and defines constants mirrored from the notebook.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

# ---------------------------------------------------------------------------
# Load .env from the backend directory
# ---------------------------------------------------------------------------
_BACKEND_DIR = Path(__file__).resolve().parent
load_dotenv(_BACKEND_DIR / ".env")

# ---------------------------------------------------------------------------
# API Keys
# ---------------------------------------------------------------------------
EIA_API_KEY: str = os.getenv("EIA_API_KEY", "YOUR_EIA_KEY")
FRED_API_KEY: str = os.getenv("FRED_API_KEY", "YOUR_FRED_KEY")
NEWS_API_KEY: str = os.getenv("NEWS_API_KEY", "YOUR_NEWS_KEY")

# ---------------------------------------------------------------------------
# Directories
# ---------------------------------------------------------------------------
MODEL_DIR: str = os.getenv("MODEL_DIR", str(_BACKEND_DIR / "models"))
CACHE_DIR: str = os.getenv("CACHE_DIR", str(_BACKEND_DIR / "cache"))
os.makedirs(MODEL_DIR, exist_ok=True)
os.makedirs(CACHE_DIR, exist_ok=True)

# ---------------------------------------------------------------------------
# Data window and cache
# ---------------------------------------------------------------------------
HISTORY_YEARS = 5
CACHE_HOURS = 12  # downloads kept in CACHE_DIR are fetched again after this

# ---------------------------------------------------------------------------
# EIA and FRED series: ID -> (column name, days until published)
#
# Each figure carries the date it describes, not the day it came out. The delay
# is how long it can take to be published. Without it the model would train on
# numbers nobody had yet.
#
# EIA and FRED spot oil prices are left out on purpose: they arrive up to nine
# days late and repeat the futures prices from Yahoo.
# ---------------------------------------------------------------------------
EIA_SERIES = {
    # US crude stocks: week ending Friday, out on Wednesday (Thursday after a holiday)
    "PET.WCRSTUS1.W": ("eia_crude_inventory", 6),
    # US oil rigs: dated the 1st of the month, out at the end of the next month
    "PET.E_ERTRRO_XR0_NUS_C.M": ("eia_rig_count", 62),
}
FRED_SERIES = {
    "DGS10": ("fred_dgs10", 5),  # daily, out the next working day (5 days over Christmas)
    "DEXUSEU": ("fred_dexuseu", 7),  # daily, a week at a time every Monday
    "CPIAUCSL": ("fred_cpi", 45),  # dated the 1st, out in the middle of the next month
    "UNRATE": ("fred_unrate", 40),  # dated the 1st, out early in the next month
}

# ---------------------------------------------------------------------------
# Yahoo Finance Tickers
# ---------------------------------------------------------------------------
YF_TICKERS = ["CL=F", "BZ=F", "DX-Y.NYB", "GC=F", "^GSPC"]

# ---------------------------------------------------------------------------
# News Sentiment
# ---------------------------------------------------------------------------
NEWS_QUERY = '"crude oil" OR "OPEC" OR "petroleum"'

# ---------------------------------------------------------------------------
# Model Hyperparameters
# ---------------------------------------------------------------------------
SEED = 42
SEQUENCE_LENGTH = 30
STACKING_SPLITS = 3
LSTM_EPOCHS_MAIN = 80
LSTM_EPOCHS_OOF = 35
BATCH_SIZE = 32

# ---------------------------------------------------------------------------
# Experiment Definitions
# ---------------------------------------------------------------------------
EXPERIMENTS = [
    ("WTI_close", 1),
    ("WTI_close", 7),
    ("Brent_close", 1),
    ("Brent_close", 7),
]


def is_placeholder_key(key: str) -> bool:
    """Check if an API key is still a placeholder."""
    if key is None:
        return True
    key = str(key).strip()
    return key == "" or key.startswith("YOUR_")
