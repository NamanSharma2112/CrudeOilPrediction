"""
US commercial crude oil inventories against their five-year range.

From the US Energy Information Administration, which publishes last week's figure
every Wednesday. The spreadsheet behind its website needs no API key.
"""

import io
import urllib.request

import pandas as pd

# Weekly U.S. ending stocks excluding the Strategic Petroleum Reserve.
SOURCE = "https://www.eia.gov/dnav/pet/hist_xls/WCESTUS1w.xls"
WEEKS = 52
YEARS = 5


def fetch_inventories() -> dict:
    with urllib.request.urlopen(SOURCE, timeout=60) as response:
        sheet = pd.read_excel(
            io.BytesIO(response.read()), sheet_name="Data 1", skiprows=2, engine="calamine"
        )
    stocks = pd.Series(sheet.iloc[:, 1].to_numpy(float), index=pd.to_datetime(sheet.iloc[:, 0]))
    return build_inventories(stocks)


def build_inventories(stocks: pd.Series) -> dict:
    """`stocks` holds thousand barrels by the Friday that ends the week."""
    stocks = stocks.dropna().sort_index() / 1000  # to million barrels
    latest_weeks = stocks.tail(WEEKS)
    # The same time of year in each of the five years before.
    earlier = pd.DataFrame(
        {
            years: stocks.reindex(
                latest_weeks.index - pd.DateOffset(years=years), method="nearest"
            ).to_numpy()
            for years in range(1, YEARS + 1)
        },
        index=latest_weeks.index,
    )
    return {
        "generated_at": pd.Timestamp.now(tz="UTC").isoformat(timespec="seconds"),
        "weeks": [
            {
                "date": f"{day:%Y-%m-%d}",
                "stocks": round(float(value), 1),
                "low": round(float(earlier.loc[day].min()), 1),
                "average": round(float(earlier.loc[day].mean()), 1),
                "high": round(float(earlier.loc[day].max()), 1),
            }
            for day, value in latest_weeks.items()
        ],
    }
