import json
import subprocess
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

import market
from inventories import build_inventories
from snapshot_ais import parse_messages

ROOT = Path(__file__).resolve().parents[2]


def test_inventories_are_compared_with_the_same_weeks_of_five_years():
    weeks = pd.date_range("2019-01-04", "2026-12-18", freq="W-FRI")
    # Each year 10 million barrels more than the year before.
    stocks = pd.Series(400_000.0 + 10_000 * (weeks.year - 2019), index=weeks)
    result = build_inventories(stocks)["weeks"]
    assert len(result) == 52
    assert result[-1] == {"date": "2026-12-18", "stocks": 470.0, "low": 420.0, "average": 440.0, "high": 460.0}


def test_quotes_use_yahoos_own_day_change(monkeypatch):
    days = pd.bdate_range("2026-11-02", periods=40)
    closes = pd.DataFrame({"Close": np.linspace(70, 90, 40)}, index=days)
    latest = {
        "regularMarketPrice": 88.0,
        "regularMarketChangePercent": 10.0,
        "regularMarketTime": pd.Timestamp("2026-12-28 09:00", tz="America/New_York"),
    }
    monkeypatch.setattr(market, "fetch_daily_bars", lambda *_, **__: (closes, latest))
    quote = market._build_quotes()["quotes"][0]
    assert quote["change_pct"] == 10.0
    assert quote["change"] == pytest.approx(8.0)
    assert len(quote["spark"]) == 30


def ais(kind: str, mmsi: int, **body) -> dict:
    meta = {"MMSI": mmsi, "ShipName": "TEST ", "latitude": 26.5, "longitude": 56.2,
            "time_utc": "2026-12-28 09:12:33.123456789 +0000 UTC"}
    return {"MessageType": kind, "MetaData": meta, "Message": {kind: body}}


def test_only_tankers_with_a_position_are_shown():
    ships = parse_messages([
        ais("PositionReport", 1, Sog=12.34, Cog=90.0),
        ais("ShipStaticData", 1, Type=80, Destination=" FUJAIRAH "),
        ais("PositionReport", 2, Sog=10.0, Cog=10.0),
        ais("ShipStaticData", 2, Type=70),  # a cargo ship
        ais("ShipStaticData", 3, Type=80),  # no position
        ais("PositionReport", 4, Sog=102.3, Cog=360.0),  # "not available"
        ais("ShipStaticData", 4, Type=89),
    ])
    assert [ship["mmsi"] for ship in ships] == [1, 4]
    assert ships[0]["destination"] == "FUJAIRAH" and ships[0]["sog"] == 12.3
    assert ships[0]["time"].startswith("2026-12-28T09:12:33")
    assert ships[1]["sog"] is None and ships[1]["cog"] is None


class Branch:
    """A local stand-in for the data branch on GitHub."""

    def __init__(self, folder: Path):
        self.folder, self.remote = folder, folder / "remote.git"
        subprocess.run(["git", "init", "--quiet", "--bare", self.remote], check=True)

    def run(self, *arguments):
        script = ROOT / ".github/scripts/data-branch.sh"
        env = {"DATA_REMOTE": f"file://{self.remote}", "PATH": "/usr/local/bin:/usr/bin:/bin", "HOME": str(self.folder)}
        subprocess.run(["bash", script, *arguments], check=True, env=env, capture_output=True)

    def publish(self, **files: dict):
        out = self.folder / "out"
        for name, content in files.items():
            path = out / f"{name}.json"
            path.parent.mkdir(exist_ok=True)
            path.write_text(json.dumps(content))
        self.run("push", out, "test", *(f"{name}.json" for name in files))

    def read(self, name: str) -> str:
        return subprocess.run(
            ["git", "-C", self.remote, "show", f"data:{name}"], check=True, capture_output=True, text=True
        ).stdout


def test_publishing_keeps_other_files_and_past_forecasts(tmp_path):
    branch = Branch(tmp_path)
    first = {"generated_at": "2027-01-04T22:30:00+00:00", "forecasts": {"wti": {"base_price": 80}}, "past": {}}
    second = {**first, "generated_at": "2027-01-05T22:30:00+00:00"}
    branch.publish(forecasts=first)
    branch.publish(market={"quotes": []})
    branch.publish(forecasts=second)

    assert json.loads(branch.read("market.json")) == {"quotes": []}
    assert json.loads(branch.read("forecasts.json")) == second
    history = [json.loads(line) for line in branch.read("forecast-history.jsonl").splitlines()]
    saved = [run for run in history if run["generated_at"].startswith("2027")]
    assert saved == [{"generated_at": first["generated_at"], "forecasts": first["forecasts"]}]

    branch.run("pull", tmp_path / "pulled")
    assert (tmp_path / "pulled/forecast-history.jsonl").exists()
