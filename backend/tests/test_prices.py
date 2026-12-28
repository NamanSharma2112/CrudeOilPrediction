import numpy as np
import pandas as pd
import pytest

import data_ingestion
from contracts import brent_switch_day, contracts_ahead, join_contract, switch_factor, wti_switch_day


def bars(close, days) -> pd.DataFrame:
    """Daily bars that open at the previous close."""
    close = pd.Series(close, index=days, dtype=float)
    opening = close.shift().fillna(close.iloc[0])
    return pd.DataFrame(
        {"Open": opening, "High": np.maximum(opening, close), "Low": np.minimum(opening, close), "Close": close}
    )


@pytest.mark.parametrize("month, day", [("2026-10", "2026-10-21"), ("2026-11", "2026-11-23"), ("2026-12", "2026-12-22")])
def test_wti_switch_days(month, day):
    assert wti_switch_day(pd.Period(month)) == pd.Timestamp(day)


@pytest.mark.parametrize("month, day", [("2026-11", "2026-11-02"), ("2026-12", "2026-12-01"), ("2026-01", "2025-12-31")])
def test_brent_switch_days(month, day):
    assert brent_switch_day(pd.Period(month)) == pd.Timestamp(day)


@pytest.mark.parametrize(
    "crude, day, tickers",
    [
        ("wti", "2026-12-21", ["CLF27.NYM", "CLG27.NYM"]),
        ("wti", "2026-12-28", ["CLG27.NYM", "CLH27.NYM"]),
        ("brent", "2026-12-28", ["BZG27.NYM", "BZH27.NYM"]),
        ("brent", "2026-12-31", ["BZH27.NYM", "BZJ27.NYM"]),
        ("brent", "2027-01-15", ["BZH27.NYM", "BZJ27.NYM"]),
    ],
)
def test_contracts_ahead(crude, day, tickers):
    assert contracts_ahead(crude, pd.Timestamp(day)) == tickers


def test_a_contract_switch_leaves_only_the_real_move():
    days = pd.bdate_range("2026-11-02", "2026-12-15")
    steady = bars(100.0, days)
    switched = bars(100.0, days)
    since = days >= "2026-11-23"
    switched.loc[since] = 95.0  # the next contract costs 5% less
    factor = switch_factor(switched, steady, wti_switch_day)
    assert (switched["Close"] * factor).to_numpy() == pytest.approx(95.0)
    assert (factor[since] == 1).all()


def test_the_latest_days_come_from_the_live_contract():
    days = pd.bdate_range("2026-10-01", "2026-12-15")
    old, new = np.linspace(100, 120, len(days)), np.linspace(90, 100, len(days))
    joined = join_contract(bars(old, days), pd.Series(1.0, index=days), bars(new, days))
    assert joined["Close"].iloc[-9:].to_numpy() == pytest.approx(new[-9:])
    earlier = joined["Close"].iloc[:-9]
    assert earlier.pct_change().dropna().to_numpy() == pytest.approx(
        pd.Series(old[:-9]).pct_change().dropna().to_numpy()
    )


def example_bars():
    days = pd.bdate_range("2026-10-01", "2026-12-15")
    table = {"wti": bars(80.0, days), "brent": bars(85.0, days)}
    others = {name: bars(np.arange(len(days)) + 1, days) for name in ("gold", "dollar", "stocks")}
    return days, {**table, **others}, {crude: frame.copy() for crude, frame in table.items()}


@pytest.mark.parametrize("now, last", [("2026-12-15 16:59", "2026-12-14"), ("2026-12-15 17:20", "2026-12-15")])
def test_a_running_day_is_left_out(now, last):
    _, table, contracts = example_bars()
    data = data_ingestion.build_table(table, contracts, pd.Timestamp(now))
    assert data.index[-1] == pd.Timestamp(last)
    assert not data.isna().any().any()


def test_negative_prices_are_left_out():
    days, table, contracts = example_bars()
    table["wti"].loc[days[10], ["Low", "Close"]] = -37.0
    data = data_ingestion.build_table(table, contracts, pd.Timestamp("2026-12-16 18:00"))
    assert days[10] not in data.index and days[11] in data.index
    assert (data["wti"] > 0).all()


def test_the_live_contract_is_the_one_with_the_live_price(monkeypatch):
    prices = {"BZG27.NYM": 90.60, "BZH27.NYM": 88.45}
    monkeypatch.setattr(
        data_ingestion, "fetch_daily_bars", lambda ticker, **_: (ticker, {"regularMarketPrice": prices[ticker]})
    )
    found = data_ingestion._live_contract("brent", 88.47, pd.Timestamp("2026-12-28 17:30"))
    assert found == "BZH27.NYM"
