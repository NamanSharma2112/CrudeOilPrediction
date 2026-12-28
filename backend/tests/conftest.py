import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


@pytest.fixture(scope="session")
def make_data():
    """Eight years of made-up prices in the shape data_ingestion.build_table returns."""

    def make(momentum: float = 0.0, seed: int = 0) -> pd.DataFrame:
        random = np.random.default_rng(seed)
        days = pd.bdate_range(end="2026-12-24", periods=2010, name="Date")
        # `momentum` is the share of each day's move that carries over to the next.
        moves = random.normal(0, 0.02, len(days))
        for day in range(1, len(days)):
            moves[day] += momentum * moves[day - 1]
        wti = 70 * np.exp(moves.cumsum())
        brent = wti * np.exp(0.05 + 0.01 * random.standard_normal(len(days)))
        walk = lambda: np.exp(random.normal(0, 0.01, len(days)).cumsum())
        return pd.DataFrame(
            {
                "wti": wti,
                "wti_quoted": wti,
                "wti_day_range": random.uniform(0.01, 0.05, len(days)),
                "brent": brent,
                "brent_quoted": brent,
                "brent_day_range": random.uniform(0.01, 0.05, len(days)),
                "gold": 2000 * walk(),
                "dollar": 100 * walk(),
                "stocks": 5000 * walk(),
            },
            index=days,
        )

    return make
