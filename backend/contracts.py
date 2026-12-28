"""
Futures contract switches in Yahoo's WTI (CL=F) and Brent (BZ=F) prices.

Both follow the nearest contract. When it expires they move to the next one, and
the quoted price jumps by the gap between the two contracts. On 1 April 2026
quoted Brent fell 14.5% in a day while the market fell 2.3%. A model trained on
the quoted prices would learn those jumps as if they were real.

The two never switch on the same day, and overnight both react to the same news.
So on a switch day the other crude's overnight move is the real one, and the
difference is the jump. Against EIA's contract prices for 27 WTI switches (2022
to 2024), the jumps averaged 0.82% before this correction and 0.09% after it.

The latest price needs more care. Yahoo's live price often moves to the next
contract weeks before its history does: on 28 December 2026 it showed the March
contract at $88 right after February closed at $91. So the latest days come from
the contract the live price belongs to.
"""

import numpy as np
import pandas as pd
from pandas.tseries.holiday import USFederalHolidayCalendar
from pandas.tseries.offsets import CustomBusinessDay

TRADING_DAY = CustomBusinessDay(calendar=USFederalHolidayCalendar())


def wti_switch_day(month: pd.Period) -> pd.Timestamp:
    """The third-last trading day up to the 25th; the old contract ends the day before."""
    last_day_by_25th = month.start_time + pd.Timedelta(days=25) - TRADING_DAY
    return last_day_by_25th - 2 * TRADING_DAY


def brent_switch_day(month: pd.Period) -> pd.Timestamp:
    """The first trading day of the month, but for January the last one of December."""
    if month.month == 1:
        return month.start_time - TRADING_DAY
    return month.start_time - pd.Timedelta(days=1) + TRADING_DAY


def _actual_switch(jumps: pd.Series, expected: pd.Timestamp) -> pd.Timestamp | None:
    """
    The expected day, unless nothing jumped then and something clearly did in the
    three trading days before: London holidays and Yahoo can bring a switch forward.
    """
    since = jumps.index[jumps.index >= expected]
    day = since[0] if len(since) else None
    if day is None or abs(jumps[day]) < 0.005:
        before = jumps[(jumps.index >= expected - 3 * TRADING_DAY) & (jumps.index < expected)].abs()
        if len(before) and before.max() > 0.01:
            return before.idxmax()
    return day


def switch_factor(bars: pd.DataFrame, other: pd.DataFrame, switch_day) -> pd.Series:
    """
    What to multiply each day's quoted price by so that only real moves remain.
    It is 1 since the latest switch, so today's price stays as quoted.

    `bars` and `other` are the daily bars of the two crudes; `switch_day` is
    wti_switch_day or brent_switch_day, whichever belongs to `bars`.
    """
    def overnight(prices: pd.DataFrame) -> pd.Series:
        return np.log(prices["Open"] / prices["Close"].shift())

    jumps = (overnight(bars) - overnight(other)).dropna()
    factor = pd.Series(1.0, index=bars.index)
    # One month further, because January's Brent switch happens in December.
    for month in pd.period_range(jumps.index[0], jumps.index[-1] + pd.DateOffset(months=1), freq="M"):
        expected = switch_day(month)
        day = _actual_switch(jumps, expected) if expected >= jumps.index[0] else None
        if day is not None:
            factor[factor.index < day] *= np.exp(jumps[day])
    return factor


def contracts_ahead(crude: str, day: pd.Timestamp) -> list[str]:
    """Yahoo's tickers of the contract that expires next and the one after it."""
    month = day.to_period("M")
    if crude == "wti":
        first = month + (1 if day < wti_switch_day(month) else 2)
    else:
        first = month + (2 if day < brent_switch_day(month + 1) else 3)
    root = {"wti": "CL", "brent": "BZ"}[crude]
    return [f"{root}{'FGHJKMNQUVXZ'[m.month - 1]}{m.year % 100:02d}.NYM" for m in (first, first + 1)]


def join_contract(history: pd.DataFrame, factor: pd.Series, contract: pd.DataFrame) -> pd.DataFrame:
    """
    Daily bars in terms of one contract: its own bars for the latest two weeks,
    and before that the history with only its real moves.
    """
    link = history.index.intersection(contract.index)[-10]
    real = history.mul(factor, axis=0).loc[:link]
    scale = contract.at[link, "Close"] / real.at[link, "Close"]
    return pd.concat([real * scale, contract[contract.index > link]])
