"""
What the models get to see on each trading day.

Everything is a percentage move or a ratio, never a price level: a model that
learned "80 dollars" would be lost as soon as oil trades somewhere else.
"""

import numpy as np
import pandas as pd

from config import CRUDES


def rsi(price: pd.Series, window: int = 14) -> pd.Series:
    change = price.diff()
    up = change.clip(lower=0).ewm(alpha=1 / window, min_periods=window).mean()
    down = -change.clip(upper=0).ewm(alpha=1 / window, min_periods=window).mean()
    return 100 * up / (up + down)


def build_features(data: pd.DataFrame, crude: str) -> pd.DataFrame:
    """One row per trading day, using only what was known that evening."""
    other_crude = next(name for name in CRUDES if name != crude)
    # In logarithms, so that differences are percentage moves.
    price = np.log(data[crude])
    other = np.log(data[other_crude])

    columns = {f"move_{days}": price.diff(days) for days in (1, 2, 5, 10, 21, 63)}
    columns |= {f"{other_crude}_{days}": other.diff(days) for days in (1, 5, 21)}
    columns |= {f"swings_{days}": price.diff().rolling(days).std() for days in (5, 21, 63)}
    columns |= {f"from_average_{days}": price - price.rolling(days).mean() for days in (50, 200)}

    macd = price.ewm(span=12).mean() - price.ewm(span=26).mean()
    columns |= {
        "day_range": data[f"{crude}_day_range"].rolling(14).mean(),
        "rsi": rsi(price),
        "macd": macd - macd.ewm(span=9).mean(),
        "bollinger": (price - price.rolling(20).mean()) / price.rolling(20).std(),
        "gap_to_other_21": (price - other) - (price - other).rolling(21).mean(),
    }

    # The dollar and the stock market close after oil does. Their same-day close
    # would let a model "predict" oil moves that had already happened by then.
    markets = {
        "gold": np.log(data["gold"]),
        "dollar": np.log(data["dollar"]).shift(),
        "stocks": np.log(data["stocks"]).shift(),
    }
    for name, series in markets.items():
        columns |= {f"{name}_{days}": series.diff(days) for days in (1, 5, 21)}

    year = 2 * np.pi * data.index.day_of_year / 365.25
    columns |= {"weekday": data.index.day_of_week, "season_sin": np.sin(year), "season_cos": np.cos(year)}
    return pd.DataFrame(columns, index=data.index)
