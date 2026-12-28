import json

import numpy as np
import pandas as pd
import pytest

from forecasting import (
    OIL_TRADING_DAY,
    build_files,
    likely_range,
    monthly_moves,
    next_days,
    past_forecasts,
    range_hit_rate,
)


@pytest.mark.parametrize(
    "friday, following",
    [
        ("2026-12-24", "2026-12-28"),  # Christmas on a Friday
        ("2026-12-31", "2027-01-04"),  # New Year's Day on a Friday
        ("2027-03-25", "2027-03-29"),  # Good Friday
        ("2027-07-02", "2027-07-06"),  # 4 July on a Sunday
        ("2026-10-09", "2026-10-12"),  # Columbus Day: oil trades
        ("2026-11-10", "2026-11-11"),  # Veterans Day: oil trades
        ("2021-06-17", "2021-06-18"),  # Juneteenth, not a holiday for oil until 2022
    ],
)
def test_next_trading_day(friday, following):
    assert pd.Timestamp(friday) + OIL_TRADING_DAY == pd.Timestamp(following)


def test_the_forecast_covers_five_real_trading_days(make_data):
    data = make_data()
    result = next_days(data, "wti", move=0.05)
    assert result["base_date"] == "2026-12-24"
    assert result["dates"] == ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-04"]
    assert result["forecast"][-1] == pytest.approx(data["wti"].iloc[-1] * np.exp(0.05), abs=0.01)
    widths = np.subtract(result["upper"], result["lower"])
    assert (np.diff(widths) > 0).all()  # less certain further ahead
    assert result["recent"][-1] == {"date": "2026-12-24", "price": result["base_price"]}


def test_the_range_holds_as_often_as_promised(make_data):
    rates = [range_hit_rate(make_data(seed=seed)["wti"]) for seed in range(8)]
    assert np.mean(rates) == pytest.approx(0.8, abs=0.04)


def test_the_range_widens_when_prices_swing_more(make_data):
    price = make_data()["wti"]
    moves = np.log(price).diff().fillna(0)
    moves.iloc[-20:] *= 3
    wild = price.iloc[0] * np.exp(moves.cumsum())
    assert likely_range(wild, 5)[1].iloc[-1] > 1.5 * likely_range(price, 5)[1].iloc[-1]


def test_published_forecasts_replace_the_replayed_ones(make_data):
    data = make_data()
    made, target = data.index[-9], data.index[-4]
    base = 100.0  # the price of the contract back then, whatever today's costs
    run = {"wti": {"base_date": f"{made:%Y-%m-%d}", "base_price": base, "dates": [f"{target:%Y-%m-%d}"],
                   "forecast": [110.0], "lower": [90.0], "upper": [120.0]}}
    earlier_model = {"wti_7": {"forecast": [1.0] * 7}}
    runs = [{"forecasts": earlier_model}, {"forecasts": run}]

    past = past_forecasts(data, "wti", moves=pd.Series(0.0, index=data.index), runs=runs)
    assert len(past) == 126
    assert [row["date"] for row in past if row["published"]] == [f"{target:%Y-%m-%d}"]
    published, replayed = past[-4], past[-3]
    assert published["forecast"] == pytest.approx(data["wti"][made] * 1.1, abs=0.01)
    assert published["lower"] == pytest.approx(data["wti"][made] * 0.9, abs=0.01)
    assert replayed["forecast"] == pytest.approx(data["wti"].iloc[-8], abs=0.01)


def test_a_contract_switch_does_not_count_as_a_miss(make_data):
    data = make_data()
    moves = pd.Series(0.0, index=data.index)
    before = past_forecasts(data, "wti", moves, runs=[])
    # Quoted prices up to three days ago were another contract's, 5% more expensive.
    data.loc[data.index[:-3], "wti_quoted"] *= 1.05
    after = past_forecasts(data, "wti", moves, runs=[])
    for old, new in zip(before, after):
        assert new["forecast"] / new["actual"] == pytest.approx(old["forecast"] / old["actual"], abs=0.001)
    assert after[0]["actual"] == pytest.approx(before[0]["actual"] * 1.05, abs=0.01)
    assert after[-1]["actual"] == before[-1]["actual"]


def test_monthly_moves():
    days = pd.bdate_range("2026-09-28", "2026-12-10")
    price = pd.Series(100.0, index=days)
    price[days >= "2026-10-30"] = 110.0
    price[days >= "2026-11-05"] = 99.0
    assert monthly_moves(pd.DataFrame({"wti": price}), "wti") == [
        {"year": 2026, "month": 10, "move_pct": 10.0},
        {"year": 2026, "month": 11, "move_pct": -10.0},
        {"year": 2026, "month": 12, "move_pct": 0.0},
    ]


def test_the_files_are_valid_json(make_data):
    files = build_files(make_data(), runs=[])
    assert set(files) == {"forecasts.json", "seasonality.json"}
    json.dumps(files, allow_nan=False)
