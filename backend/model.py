"""
The forecast models and the test they have to pass.

Three models learn the move over the next five trading days, and the forecast is
their average. Oil prices are close to unpredictable, so the bar is the simplest
forecast there is: "the price stays the same". The test replays the last two
years. Every month it trains again on the five years before, using only weeks
that had ended by then, and forecasts the days that follow.
"""

import math

import numpy as np
import pandas as pd
from lightgbm import LGBMRegressor
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBRegressor

from config import HORIZON, MAX_LUCK, REFIT_DAYS, TEST_DAYS, TRAIN_DAYS
from features import build_features

NO_CHANGE = "No change"
AVERAGE = "Average of the three"

# Kept simple on purpose: with this little signal, larger models learn noise.
_TREES = dict(
    n_estimators=150, learning_rate=0.03, subsample=0.7, colsample_bytree=0.5, reg_lambda=10,
    random_state=42, n_jobs=1,
)
MODELS = {
    "Ridge regression": lambda: make_pipeline(StandardScaler(), Ridge(alpha=1000)),
    "XGBoost": lambda: XGBRegressor(max_depth=3, min_child_weight=50, **_TREES),
    "LightGBM": lambda: LGBMRegressor(
        num_leaves=8, min_child_samples=50, subsample_freq=1, verbose=-1, **_TREES
    ),
}


def daily_swing(price: pd.Series) -> pd.Series:
    """How much the price currently moves in a day; recent days count most."""
    return np.log(price).diff().ewm(alpha=0.06, min_periods=60).std()


def _predict(inputs: pd.DataFrame, target: pd.Series, rows: pd.DataFrame) -> pd.DataFrame:
    """Train every model on inputs and target, then forecast `rows`."""
    predictions = pd.DataFrame(
        {name: make().fit(inputs, target).predict(rows) for name, make in MODELS.items()},
        index=rows.index,
    )
    predictions.insert(0, AVERAGE, predictions.mean(axis=1))
    return predictions


def luck(gains: np.ndarray) -> float:
    """
    How likely an average gain this large is if the model is no better than "no
    change" (Diebold-Mariano test). Neighbouring weeks overlap and so repeat
    each other, which the Newey-West variance allows for.
    """
    n, rest = len(gains), gains - gains.mean()
    variance = rest @ rest / n
    for lag in range(1, HORIZON):
        variance += 2 * (1 - lag / HORIZON) * (rest[lag:] @ rest[:-lag]) / n
    if variance <= 0:
        return 1.0
    return 0.5 * math.erfc(gains.mean() / math.sqrt(variance / n) / math.sqrt(2))


def test_and_forecast(data: pd.DataFrame, crude: str) -> tuple[pd.Series, dict]:
    """
    Returns the forecast moves over five trading days (0.02 is about 2% up), by
    the day they start on: every day of the test, then today. They are all 0
    unless the models passed the test. The second value is the test results.
    """
    price = np.log(data[crude])
    inputs = build_features(data, crude)
    # Judge every week against the swings at the time, so that wild months don't
    # drown out the calm ones.
    scale = daily_swing(data[crude]) * math.sqrt(HORIZON)
    usable = inputs.notna().all(axis=1) & scale.notna()
    inputs, scale = inputs[usable], scale[usable]
    move = (price.shift(-HORIZON) - price)[usable]
    target = move / scale

    ended = len(target) - HORIZON  # the last five have not had their week yet
    first = ended - TEST_DAYS
    if first - HORIZON < TRAIN_DAYS:
        raise ValueError(f"Only {len(target)} usable trading days, too few to train and test")

    # The test, and then the same for today. Training stops HORIZON days before
    # the first forecast: the weeks after that had not ended yet.
    parts = []
    for start in [*range(first, ended, REFIT_DAYS), len(target) - 1]:
        known = slice(start - HORIZON - TRAIN_DAYS + 1, start - HORIZON + 1)
        rows = inputs.iloc[start : min(start + REFIT_DAYS, ended) if start < ended else None]
        parts.append(_predict(inputs.iloc[known], target.iloc[known], rows))
    predicted = pd.concat(parts).mul(scale, axis=0).dropna()
    predicted.insert(0, NO_CHANGE, 0.0)

    tested = predicted.iloc[:-1]
    actual = move[tested.index]
    errors = tested.apply(lambda column: (np.exp(column) - np.exp(actual)).abs())
    chance = luck((errors[NO_CHANGE] - errors[AVERAGE]).to_numpy())
    published = chance < MAX_LUCK
    results = {
        "from": f"{tested.index[0]:%Y-%m-%d}",
        "to": f"{tested.index[-1]:%Y-%m-%d}",
        "forecasts": len(tested),
        "models": [
            {
                "name": name,
                "error_pct": round(errors[name].mean() * 100, 2),
                "direction_pct": None
                if name == NO_CHANGE
                else round((np.sign(tested[name]) == np.sign(actual)).mean() * 100),
            }
            for name in tested
        ],
        "luck": round(chance, 3),
        "published": published,
    }
    return predicted[AVERAGE if published else NO_CHANGE], results
