"""
Daily prices for the forecast: one row per finished trading day.

"wti" and "brent" are closing prices of the futures contract that Yahoo's live
price belongs to. Earlier contracts are scaled to it, so that every change is a
real one (see contracts.py). "wti_quoted" is the closing price as quoted that day.
"wti_day_range" is (high - low) / close. "gold", "dollar" and "stocks" are closing
prices as quoted.
"""

import pandas as pd

from config import CRUDES, HISTORY_YEARS, OTHER_MARKETS
from contracts import brent_switch_day, contracts_ahead, join_contract, switch_factor, wti_switch_day
from yahoo import fetch_daily_bars

PRICES = ["Open", "High", "Low", "Close"]


def fetch_trading_days() -> pd.DataFrame:
    now = pd.Timestamp.now(tz="America/New_York").tz_localize(None)
    start = (now - pd.DateOffset(years=HISTORY_YEARS)).strftime("%Y-%m-%d")
    bars, contracts = {}, {}
    for crude, ticker in CRUDES.items():
        bars[crude], live = fetch_daily_bars(ticker, start=start)
        contracts[crude] = _live_contract(crude, live["regularMarketPrice"], now)
    for name, ticker in OTHER_MARKETS.items():
        bars[name] = fetch_daily_bars(ticker, start=start)[0]
    return build_table(bars, contracts, now)


def _live_contract(crude: str, live_price: float, now: pd.Timestamp) -> pd.DataFrame:
    """Daily bars of the contract whose price is the live one."""
    found = [fetch_daily_bars(ticker, period="3mo") for ticker in contracts_ahead(crude, now.normalize())]
    return min(found, key=lambda contract: abs(contract[1]["regularMarketPrice"] - live_price))[0]


def build_table(
    bars: dict[str, pd.DataFrame], contracts: dict[str, pd.DataFrame], now: pd.Timestamp
) -> pd.DataFrame:
    """`bars` are Yahoo's daily bars by name, `contracts` those of the live contracts."""
    # Oil trades until 17:00 in New York; before that the day's bar is unfinished.
    finished = (now - pd.Timedelta(hours=17)).normalize()

    # Yahoo's last bar can be from another contract than the days before it.
    history = {crude: bars[crude][PRICES].iloc[:-1] for crude in CRUDES}
    # Leaves out 20 and 21 April 2020, when the expiring WTI contract fell below zero.
    history = {crude: table[(table > 0).all(axis=1)] for crude, table in history.items()}
    days = history["wti"].index.intersection(history["brent"].index)
    wti, brent = history["wti"].loc[days], history["brent"].loc[days]
    real = {
        "wti": join_contract(wti, switch_factor(wti, brent, wti_switch_day), contracts["wti"][PRICES]),
        "brent": join_contract(brent, switch_factor(brent, wti, brent_switch_day), contracts["brent"][PRICES]),
    }

    days = real["wti"].index.intersection(real["brent"].index)
    days = days[days <= finished]
    data = pd.DataFrame(index=days)
    for crude, table in real.items():
        data[crude] = table["Close"]
        data[f"{crude}_quoted"] = bars[crude]["Close"].reindex(days).fillna(table["Close"])
        data[f"{crude}_day_range"] = (table["High"] - table["Low"]) / table["Close"]
    for name in OTHER_MARKETS:
        data[name] = bars[name]["Close"].dropna().reindex(days, method="ffill")
    return data
