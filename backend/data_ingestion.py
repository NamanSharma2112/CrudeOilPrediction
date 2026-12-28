"""
Data Ingestion — fetch and cache data from EIA, FRED, yfinance, and NewsAPI.
Extracted from crudeoil.ipynb sections 2–4.
"""

import os
import time
from typing import Optional

import pandas as pd
import requests

from config import (
    EIA_API_KEY,
    FRED_API_KEY,
    NEWS_API_KEY,
    CACHE_DIR,
    CACHE_HOURS,
    HISTORY_YEARS,
    EIA_SERIES,
    FRED_SERIES,
    YF_TICKERS,
    NEWS_QUERY,
    is_placeholder_key,
)
from contracts import brent_switch_day, switch_factor, wti_switch_day
from yahoo import fetch_daily_bars

# ======================================================================
# Utility Helpers
# ======================================================================

def cache_file(name: str) -> str:
    return os.path.join(CACHE_DIR, f"{name}.csv")


def load_cached_dataframe(name: str, parse_dates: bool = True) -> Optional[pd.DataFrame]:
    path = cache_file(name)
    if not os.path.exists(path) or time.time() - os.path.getmtime(path) > CACHE_HOURS * 3600:
        return None
    try:
        df = pd.read_csv(path)
        if parse_dates and "date" in df.columns:
            df["date"] = pd.to_datetime(df["date"], errors="coerce")
        print(f"Loaded cache: {path} ({len(df):,} rows)")
        return df
    except Exception as exc:
        print(f"[CACHE READ ERROR] {name}: {exc}")
        return None


def save_cached_dataframe(df: pd.DataFrame, name: str) -> None:
    path = cache_file(name)
    try:
        to_save = df.copy()
        if isinstance(to_save.index, pd.DatetimeIndex):
            to_save = to_save.reset_index().rename(
                columns={to_save.index.name or "index": "date"}
            )
        to_save.to_csv(path, index=False)
        print(f"Saved cache: {path} ({len(to_save):,} rows)")
    except Exception as exc:
        print(f"[CACHE WRITE ERROR] {name}: {exc}")


def request_json(url: str, headers: dict, timeout: int = 30, retries: int = 3):
    for attempt in range(1, retries + 1):
        try:
            response = requests.get(url, headers=headers, timeout=timeout)
            response.raise_for_status()
            return response.json()
        except Exception as exc:
            print(f"[HTTP] {url} attempt {attempt}/{retries} failed: {exc}")
            if attempt == retries:
                raise
            time.sleep(2**attempt)


def history_days() -> pd.DatetimeIndex:
    """Every calendar day of the history window, up to today."""
    today = pd.Timestamp.today().normalize()
    return pd.date_range(today - pd.DateOffset(years=HISTORY_YEARS), today, name="date")


def to_daily_index(df: pd.DataFrame, date_col: str = "date") -> pd.DataFrame:
    out = df.copy()
    if date_col in out.columns:
        out[date_col] = pd.to_datetime(out[date_col], errors="coerce")
        out = out.dropna(subset=[date_col]).set_index(date_col)
    if not isinstance(out.index, pd.DatetimeIndex):
        out.index = pd.to_datetime(out.index, errors="coerce")
    out = out.sort_index()
    out = out[~out.index.duplicated(keep="last")]
    return out.reindex(history_days())


def known_by_day(figures: pd.Series, delay_days: int) -> pd.Series:
    """For every day of the window, the latest figure that was public by then."""
    published = figures.dropna().sort_index().shift(freq=pd.Timedelta(days=delay_days))
    return published.reindex(history_days(), method="ffill")


# ======================================================================
# EIA and FRED (optional, each needs a free API key)
# ======================================================================

def fetch_official_figures(
    source: str, api_key: str, series: dict, fetch_one, force_refresh: bool
) -> pd.DataFrame:
    """One column per series. Without a key, or if a series fails, its column is left out."""
    table = pd.DataFrame(index=history_days())
    if is_placeholder_key(api_key):
        print(f"[{source}] No API key set, skipping.")
        return table

    cache_name = f"{source.lower()}_dataset"
    if not force_refresh:
        cached = load_cached_dataframe(cache_name)
        if cached is not None and len(cached) > 0:
            return to_daily_index(cached).ffill()

    for series_id, (col_name, delay_days) in series.items():
        try:
            figures = fetch_one(series_id)
            table[col_name] = known_by_day(figures, delay_days)
            print(f"[{source}] Fetched {series_id} ({len(figures):,} rows)")
        except Exception as exc:
            print(f"[{source} ERROR] series {series_id}: {exc}")
    if len(table.columns) == len(series):
        save_cached_dataframe(table, cache_name)
    return table


def fetch_eia_series(series_id: str) -> pd.Series:
    # The key goes in a header, so it can't end up in a logged URL.
    payload = request_json(
        f"https://api.eia.gov/v2/seriesid/{series_id}", headers={"X-Api-Key": EIA_API_KEY}
    )
    rows = pd.DataFrame(payload["response"]["data"])
    return pd.Series(
        pd.to_numeric(rows["value"], errors="coerce").to_numpy(),
        index=pd.to_datetime(rows["period"]),
    )


def fetch_eia_dataset(force_refresh: bool = False) -> pd.DataFrame:
    return fetch_official_figures("EIA", EIA_API_KEY, EIA_SERIES, fetch_eia_series, force_refresh)


def fetch_fred_series(series_id: str) -> pd.Series:
    from fredapi import Fred

    return Fred(api_key=FRED_API_KEY).get_series(series_id)


def fetch_fred_dataset(force_refresh: bool = False) -> pd.DataFrame:
    return fetch_official_figures("FRED", FRED_API_KEY, FRED_SERIES, fetch_fred_series, force_refresh)


# ======================================================================
# Yahoo Finance
# ======================================================================

def clean_ticker_name(ticker: str) -> str:
    return "".join(ch if ch.isalnum() else "_" for ch in ticker)


def fetch_yfinance_dataset(force_refresh: bool = False) -> pd.DataFrame:
    cache_name = "yahoo_dataset"
    if not force_refresh:
        cached = load_cached_dataframe(cache_name)
        if cached is not None and len(cached) > 0:
            return to_daily_index(cached).ffill()

    start = history_days()[0].strftime("%Y-%m-%d")
    bars = {ticker: fetch_daily_bars(ticker, start=start)[0] for ticker in YF_TICKERS}
    yf_df = pd.concat(
        [
            table.rename(columns=str.lower).add_prefix(f"{clean_ticker_name(ticker)}_")
            for ticker, table in bars.items()
        ],
        axis=1,
    )
    wti, brent = bars["CL=F"], bars["BZ=F"]
    yf_df["WTI_switch_factor"] = switch_factor(wti, brent, wti_switch_day)
    yf_df["Brent_switch_factor"] = switch_factor(brent, wti, brent_switch_day)
    yf_df = to_daily_index(yf_df).ffill()
    save_cached_dataframe(yf_df, cache_name)
    print(f"[YFINANCE] shape={yf_df.shape}")
    return yf_df


# ======================================================================
# News Sentiment
# ======================================================================

def fetch_news_sentiment_dataset(
    force_refresh: bool = False, max_pages: int = 20
) -> pd.DataFrame:
    cache_name = "newsapi_sentiment"
    if not force_refresh:
        cached = load_cached_dataframe(cache_name)
        if cached is not None and len(cached) > 0:
            out = to_daily_index(cached)
            if "news_sentiment" in out.columns:
                out["news_sentiment"] = out["news_sentiment"].ffill().fillna(0.0)
            if "news_article_count" in out.columns:
                out["news_article_count"] = out["news_article_count"].ffill().fillna(0.0)
            return out

    empty = to_daily_index(
        pd.DataFrame(columns=["date", "news_sentiment", "news_article_count"])
    )
    if is_placeholder_key(NEWS_API_KEY):
        print("[NEWSAPI] Placeholder API key. Returning empty sentiment DataFrame.")
        empty["news_sentiment"] = 0.0
        empty["news_article_count"] = 0.0
        return empty

    try:
        from newsapi import NewsApiClient
        from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

        client = NewsApiClient(api_key=NEWS_API_KEY)
        analyzer = SentimentIntensityAnalyzer()
    except Exception as exc:
        print(f"[NEWSAPI ERROR] Client initialization failed: {exc}")
        empty["news_sentiment"] = 0.0
        empty["news_article_count"] = 0.0
        return empty

    rows = []
    days = history_days()
    try:
        for page in range(1, max_pages + 1):
            result = client.get_everything(
                q=NEWS_QUERY,
                from_param=days[0].strftime("%Y-%m-%d"),
                to=days[-1].strftime("%Y-%m-%d"),
                language="en",
                sort_by="publishedAt",
                page_size=100,
                page=page,
            )
            articles = result.get("articles", [])
            if len(articles) == 0:
                break

            for art in articles:
                title = (art.get("title") or "").strip()
                published_at = art.get("publishedAt")
                if published_at is None or title == "":
                    continue
                dt = pd.to_datetime(published_at, errors="coerce")
                if pd.isna(dt):
                    continue
                score = analyzer.polarity_scores(title).get("compound", 0.0)
                rows.append({"date": dt.normalize(), "compound": score})

            total_results = result.get("totalResults", 0)
            if page * 100 >= total_results:
                break
            time.sleep(0.25)

        if len(rows) == 0:
            print("[NEWSAPI] No articles retrieved. Using default zeros.")
            empty["news_sentiment"] = 0.0
            empty["news_article_count"] = 0.0
            return empty

        sentiment = pd.DataFrame(rows)
        sentiment = sentiment.groupby("date", as_index=False).agg(
            news_sentiment=("compound", "mean"),
            news_article_count=("compound", "size"),
        )
        sentiment = to_daily_index(sentiment)
        sentiment["news_sentiment"] = sentiment["news_sentiment"].ffill().fillna(0.0)
        sentiment["news_article_count"] = (
            sentiment["news_article_count"].ffill().fillna(0.0)
        )

        save_cached_dataframe(sentiment, cache_name)
        print(f"[NEWS_SENTIMENT] shape={sentiment.shape}")
        return sentiment
    except Exception as exc:
        print(f"[NEWSAPI ERROR] Fetch failed: {exc}")
        empty["news_sentiment"] = 0.0
        empty["news_article_count"] = 0.0
        return empty


# ======================================================================
# Unified Daily Merge
# ======================================================================

def build_unified_daily_df(
    eia_data: pd.DataFrame,
    fred_data: pd.DataFrame,
    yf_data: pd.DataFrame,
    news_data: pd.DataFrame,
) -> pd.DataFrame:
    merged = pd.concat([eia_data, fred_data, yf_data, news_data], axis=1).ffill()
    merged["WTI_close"] = merged["CL_F_close"]
    merged["Brent_close"] = merged["BZ_F_close"]
    return merged.dropna(subset=["WTI_close", "Brent_close"])


def fetch_all_data(force_refresh: bool = False) -> pd.DataFrame:
    """Convenience wrapper: fetch everything and return the unified DataFrame."""
    eia_df = fetch_eia_dataset(force_refresh=force_refresh)
    fred_df = fetch_fred_dataset(force_refresh=force_refresh)
    yf_df = fetch_yfinance_dataset(force_refresh=force_refresh)
    news_df = fetch_news_sentiment_dataset(force_refresh=force_refresh)
    return build_unified_daily_df(eia_df, fred_df, yf_df, news_df)
