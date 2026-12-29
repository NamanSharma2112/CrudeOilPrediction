"""
How many tankers pass the straits that oil travels through.

From IMF PortWatch, which counts ships by their position signals and publishes
new days once a week. Ships that turn their signal off are missing.
"""

import csv
import io
import time
import urllib.request
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

SOURCE = "https://portwatch.imf.org/api/download/v1/items/3da2b9ca97684916b75c4013f95d18ab/csv?layers=0"
ATTEMPTS = 5

# id on the site -> name in the file
STRAITS = {
    "hormuz": "Strait of Hormuz",
    "bab-el-mandeb": "Bab el-Mandeb Strait",
    "suez": "Suez Canal",
    "good-hope": "Cape of Good Hope",
    "bosporus": "Bosporus Strait",
    "malacca": "Malacca Strait",
    "panama": "Panama Canal",
}
# What to compare with: the last year before ships were attacked in the Red Sea.
USUAL_YEAR = 2023


def fetch_straits() -> dict:
    return build_straits(_download())


def _download() -> str:
    for attempt in range(1, ATTEMPTS + 1):
        with urllib.request.urlopen(SOURCE, timeout=120) as response:
            if "csv" in response.headers.get("Content-Type", ""):
                return response.read().decode("utf-8-sig")
        time.sleep(10 * attempt)  # The file is being prepared.
    raise ValueError("IMF PortWatch did not send its file")


def build_straits(file: str) -> dict:
    tankers = defaultdict(dict)
    for row in csv.DictReader(io.StringIO(file)):
        tankers[row["portname"]][date.fromisoformat(row["date"][:10].replace("/", "-"))] = int(row["n_tanker"])

    last_day = min(max(tankers[name]) for name in STRAITS.values())
    straits = []
    for strait, name in STRAITS.items():
        by_day = tankers[name]
        # Weeks that end on the last day, so that the latest one is complete.
        ends = [last_day - timedelta(weeks=n) for n in range((last_day - date(USUAL_YEAR, 1, 1)).days // 7)][::-1]
        weeks = [{"date": f"{end}", "tankers": _average([by_day.get(end - timedelta(days=n)) for n in range(7)])} for end in ends]
        straits.append({
            "id": strait,
            "usual": _average([count for day, count in by_day.items() if day.year == USUAL_YEAR]),
            "weeks": [week for week in weeks if week["tankers"] is not None],
        })
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "until": f"{last_day}",
        "usual_year": USUAL_YEAR,
        "straits": straits,
    }


def _average(counts: list[int | None]) -> float | None:
    known = [count for count in counts if count is not None]
    return round(sum(known) / len(known), 1) if known else None
