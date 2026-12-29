"""
How likely people think the next steps in these conflicts are.

From Polymarket, where people bet money on such questions: the price of a "yes"
is the chance they see. Its public search needs no key.
"""

import json
import re
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone

SEARCH = "https://gamma-api.polymarket.com/public-search"

# conflict, what the title on Polymarket starts with, what its rules say in plain
# words, and whether the chance is for something to happen "by" a date or to stay
# so "until" then. A question that no longer exists there disappears from the site.
QUESTIONS = [
    ("iran", "Strait of Hormuz traffic returns to normal by", "At least 60 ships a day sail through the Strait of Hormuz again", "by"),
    ("iran", "US-Iran Hormuz Agreement by", "The US and Iran agree on letting ships through the Strait of Hormuz", "by"),
    ("iran", "US announces end of Iranian blockade by", "The US ends its naval blockade of Iran", "by"),
    ("iran", "US-Iran effective ceasefire continues through", "No US air or missile strikes on Iran", "until"),
    ("red-sea", "Bab el-Mandeb Strait effectively closed by", "Traffic through the Bab el-Mandeb falls to 10 ships a day or fewer", "by"),
    ("red-sea", "Houthi x Saudi Arabia effective ceasefire begins by", "The Houthis and Saudi Arabia stop attacking each other for two weeks", "by"),
    ("ukraine", "Russia x Ukraine Ceasefire by", "A ceasefire that lasts at least ten days", "by"),
    ("ukraine", "Ukraine signs peace deal with Russia by", "Ukraine signs a peace or ceasefire agreement with Russia", "by"),
    ("israel", "Israel x Iran ceasefire continues through", "No Israeli or Iranian strikes on each other", "until"),
    ("oil", "Crude Oil all time high by", "US crude oil passes its record price of $147 from 2008", "by"),
]
DATES = 4
# Leave out dates that are almost over, and prices nobody really trades at.
DAYS_AHEAD = 7
WIDEST_SPREAD = 0.1


def fetch_odds() -> dict:
    today = datetime.now(timezone.utc).date()
    questions = []
    for conflict, title, question, kind in QUESTIONS:
        query = urllib.parse.urlencode({"q": title, "limit_per_type": 10, "events_status": "active", "optimized": "true"})
        request = urllib.request.Request(f"{SEARCH}?{query}", headers={"User-Agent": "oil-dashboard/1.0"})
        with urllib.request.urlopen(request, timeout=30) as response:
            chances = read_chances(json.load(response).get("events") or [], title, today)
        if chances:
            questions.append({"conflict": conflict, "question": question, "kind": kind, "chances": chances})
    if not questions:
        raise ValueError("no open questions found on Polymarket")
    return {"generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "questions": questions}


def read_chances(events: list[dict], title: str, today: date) -> list[dict]:
    """The chance in percent for each date, from every open question with this title."""
    chances = {}
    for event in events:
        if not event["title"].strip().lower().startswith(title.lower()):
            continue
        for market in event["markets"]:
            day = _deadline(market.get("groupItemTitle") or market["question"], event["endDate"])
            if market.get("closed") or day is None or day < today + timedelta(days=DAYS_AHEAD):
                continue
            if float(market.get("spread") or 1) > WIDEST_SPREAD:
                continue
            chances[day] = round(float(market["outcomePrices"][0]) * 100, 1)
    days = sorted(chances)
    if len(days) > DATES:  # the nearest ones and the last
        days = [*days[: DATES - 1], days[-1]]
    return [{"date": f"{day}", "percent": chances[day]} for day in days]


def _deadline(label: str, event_ends: str) -> date | None:
    """"March 31, 2027", or "March 31" in the year before the event ends."""
    match = re.search(r"([A-Z][a-z]+) (\d{1,2})(?:, (\d{4}))?", label)
    if not match:
        return None
    ends = date.fromisoformat(event_ends[:10])
    try:
        day = datetime.strptime(f"{match[1]} {match[2]} {match[3] or ends.year}", "%B %d %Y").date()
    except ValueError:
        return None
    return day if match[3] or day <= ends else day.replace(year=ends.year - 1)
