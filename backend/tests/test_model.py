import numpy as np
import pandas as pd
import pytest

from features import build_features
from model import AVERAGE, NO_CHANGE, luck, test_and_forecast as run_test


@pytest.fixture(scope="module")
def random_prices(make_data):
    return make_data()


@pytest.fixture(scope="module")
def prices_with_a_pattern(make_data):
    return make_data(momentum=0.6)


@pytest.fixture(scope="module")
def found_pattern(prices_with_a_pattern):
    return run_test(prices_with_a_pattern, "wti")


def error_of(results: dict, name: str) -> float:
    return next(model["error_pct"] for model in results["models"] if model["name"] == name)


def test_random_prices_are_not_forecast(random_prices):
    moves, results = run_test(random_prices, "wti")
    assert not results["published"]
    assert (moves == 0).all()
    # The last two years are tested, up to the last forecast whose week is over.
    assert results["forecasts"] == 500
    assert results["to"] == f"{random_prices.index[-6]:%Y-%m-%d}"
    assert len(moves) == 501 and moves.index[-1] == random_prices.index[-1]


def test_a_real_pattern_is_found_and_published(found_pattern):
    moves, results = found_pattern
    assert results["published"]
    assert results["luck"] < 0.01
    assert error_of(results, AVERAGE) < error_of(results, NO_CHANGE)
    assert moves.iloc[-1] != 0


def test_forecasts_never_use_later_prices(prices_with_a_pattern, found_pattern):
    moves, _ = found_pattern
    day = prices_with_a_pattern.index[-200]
    changed = prices_with_a_pattern.copy()
    changed.loc[changed.index > day] *= 1.05
    after_change, results = run_test(changed, "wti")
    assert results["published"]
    pd.testing.assert_series_equal(moves[:day], after_change[:day])
    assert not np.allclose(moves[day:].iloc[1:], after_change[day:].iloc[1:])


def test_inputs_never_use_later_prices(random_prices):
    data = random_prices
    day = data.index[1500]
    changed = data.copy()
    changed.loc[changed.index > day] *= 1.5
    before = build_features(data, "wti").loc[:day]
    pd.testing.assert_frame_equal(before, build_features(changed, "wti").loc[:day])


def test_dollar_and_stocks_are_a_day_old(random_prices):
    data = random_prices
    today = data.index[-1]
    changed = data.copy()
    changed.loc[today, ["dollar", "stocks"]] *= 1.1
    pd.testing.assert_series_equal(
        build_features(data, "wti").loc[today], build_features(changed, "wti").loc[today]
    )


def test_luck():
    random = np.random.default_rng(0)
    assert luck(random.normal(0.0, 1, 500)) > 0.05
    assert luck(random.normal(0.3, 1, 500)) < 0.001
    assert luck(random.normal(-0.3, 1, 500)) > 0.999
    assert luck(np.zeros(500)) == 1.0
    # Each value five times in a row holds a fifth of the information.
    gains = random.normal(0.15, 1, 100)
    assert luck(np.repeat(gains, 5)) > 5 * luck(random.permutation(np.repeat(gains, 5)))
