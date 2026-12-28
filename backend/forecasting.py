"""
Turns prices into what the site shows: the forecast for the next five trading
days with its likely range, and how earlier forecasts turned out.
"""

import math

import numpy as np
import pandas as pd
from pandas.tseries.holiday import (
    AbstractHolidayCalendar,
    GoodFriday,
    Holiday,
    USLaborDay,
    USMartinLutherKingJr,
    USMemorialDay,
    USPresidentsDay,
    USThanksgivingDay,
    nearest_workday,
    sunday_to_monday,
)
from pandas.tseries.offsets import CustomBusinessDay

from config import CRUDES, HORIZON, PAST_DAYS, RANGE_SHARE, TEST_DAYS
from model import daily_swing, test_and_forecast


class OilHolidays(AbstractHolidayCalendar):
    """Weekdays without an oil price: matches Yahoo's history since 2018."""

    rules = [
        Holiday("New Year", month=1, day=1, observance=sunday_to_monday),
        USMartinLutherKingJr,
        USPresidentsDay,
        GoodFriday,
        USMemorialDay,
        Holiday("Juneteenth", month=6, day=19, start_date="2022-06-01", observance=nearest_workday),
        Holiday("Independence Day", month=7, day=4, observance=nearest_workday),
        USLaborDay,
        USThanksgivingDay,
        Holiday("Christmas", month=12, day=25, observance=nearest_workday),
    ]


OIL_TRADING_DAY = CustomBusinessDay(calendar=OilHolidays())


def _iso(day: pd.Timestamp) -> str:
    return day.strftime("%Y-%m-%d")


# ======================================================================
# Likely range
# ======================================================================

def _moves_against_swings(price: pd.Series, days: int) -> pd.Series:
    """Every finished `days`-day move, divided by how much was usual when it began."""
    usual = daily_swing(price) * math.sqrt(days)
    return np.log(price).diff(days) / usual.shift(days)


def likely_range(price: pd.Series, days: int) -> tuple[pd.Series, pd.Series]:
    """
    For each day, the smallest and largest move to expect over the next `days`
    trading days: the past 500 moves without their extremes, scaled to how much
    the price is swinging now.
    """
    past = _moves_against_swings(price, days).rolling(TEST_DAYS)
    usual = daily_swing(price) * math.sqrt(days)
    outside = (1 - RANGE_SHARE) / 2
    return past.quantile(outside) * usual, past.quantile(1 - outside) * usual


def range_hit_rate(price: pd.Series) -> float:
    """How often, in the test period, the price a week later was inside the range."""
    low, high = likely_range(price, HORIZON)
    actual = np.log(price).shift(-HORIZON) - np.log(price)
    weeks = pd.DataFrame({"actual": actual, "low": low, "high": high}).dropna().tail(TEST_DAYS)
    return float(weeks["actual"].between(weeks["low"], weeks["high"]).mean())


# ======================================================================
# Forecast
# ======================================================================

def next_days(data: pd.DataFrame, crude: str, move: float) -> dict:
    """The forecast for each of the next five trading days."""
    price = data[crude]
    today, latest = price.index[-1], float(price.iloc[-1])

    forecast, lower, upper = [], [], []
    for day in range(1, HORIZON + 1):
        middle = move * day / HORIZON  # an even path to the forecast for the fifth day
        low, high = (float(side.iloc[-1]) for side in likely_range(price, day))
        forecast.append(round(latest * math.exp(middle), 2))
        lower.append(round(latest * math.exp(middle + low), 2))
        upper.append(round(latest * math.exp(middle + high), 2))

    return {
        # The latest month of the futures contract being forecast. Until its latest
        # switch the quoted price was another contract's, so it differs from this.
        "recent": [{"date": _iso(day), "price": round(float(p), 2)} for day, p in price.tail(21).items()],
        "base_date": _iso(today),
        "base_price": round(latest, 2),
        "dates": [_iso(today + day * OIL_TRADING_DAY) for day in range(1, HORIZON + 1)],
        "forecast": forecast,
        "lower": lower,
        "upper": upper,
    }


# ======================================================================
# How earlier forecasts turned out
# ======================================================================

def past_forecasts(data: pd.DataFrame, crude: str, moves: pd.Series, runs: list[dict]) -> list[dict]:
    """
    The forecasts for the last PAST_DAYS trading days, each made five trading
    days earlier, next to what the price became.

    A day without a published forecast gets the one this method would have made,
    using only prices known at the time. `runs` are the published ones.

    Prices are as quoted on the day itself. If the quote moved to the next futures
    contract since the forecast was made, the forecast is converted to that one.
    """
    price, quoted = data[crude], data[f"{crude}_quoted"]
    low, high = likely_range(price, HORIZON)
    table = pd.DataFrame({"forecast": moves, "lower": moves + low, "upper": moves + high})
    prices = list(table)
    table = np.exp(table).mul(price, axis=0).shift(HORIZON)
    table["published"] = False

    for run in runs:
        past = run["forecasts"].get(crude)
        if not past:  # a run of the model used until December 2026 ("wti_7" etc.)
            continue
        made, target = pd.Timestamp(past["base_date"]), pd.Timestamp(past["dates"][-1])
        if made in table.index and target in table.index:
            for column in prices:
                table.loc[target, column] = past[column][-1] / past["base_price"] * price[made]
            table.loc[target, "published"] = True

    table[prices] = table[prices].mul(quoted / price, axis=0)
    return [
        {
            "date": _iso(day),
            "actual": round(float(quoted[day]), 2),
            "forecast": round(float(row["forecast"]), 2),
            "lower": round(float(row["lower"]), 2),
            "upper": round(float(row["upper"]), 2),
            "published": bool(row["published"]),
        }
        for day, row in table.tail(PAST_DAYS).iterrows()
    ]


# ======================================================================
# Seasonal pattern
# ======================================================================

def monthly_moves(data: pd.DataFrame, crude: str) -> list[dict]:
    """Percentage move in every calendar month; the current one is not over yet."""
    month_ends = data[crude].groupby(data.index.to_period("M")).last()
    moves = month_ends.pct_change().dropna() * 100
    return [
        {"year": month.year, "month": month.month, "move_pct": round(float(move), 1)}
        for month, move in moves.items()
    ]


# ======================================================================
# Everything for the site
# ======================================================================

def build_files(data: pd.DataFrame, runs: list[dict]) -> dict[str, dict]:
    """The files the site reads, by name. `runs` are the forecasts published before."""
    generated_at = pd.Timestamp.now(tz="UTC").isoformat(timespec="seconds")
    forecasts, accuracy, past = {}, {}, {}
    for crude in CRUDES:
        moves, results = test_and_forecast(data, crude)
        forecasts[crude] = next_days(data, crude, float(moves.iloc[-1]))
        past[crude] = past_forecasts(data, crude, moves, runs)
        accuracy[crude] = {
            **results,
            "range_share": RANGE_SHARE,
            "range_hit_rate": round(range_hit_rate(data[crude]), 3),
        }
    return {
        "forecasts.json": {
            "generated_at": generated_at,
            "forecasts": forecasts,
            "accuracy": accuracy,
            "past": past,
        },
        "seasonality.json": {
            "generated_at": generated_at,
            "until": _iso(data.index[-1]),
            "monthly_moves": {crude: monthly_moves(data, crude) for crude in CRUDES},
        },
    }
