"""
What happened in the last week in the wars that matter for oil.

From Wikipedia's "Current events" pages: one page per day, on which volunteers
sum up each event in a sentence or two with links to the reporting. The text may
be reused under CC BY-SA 4.0 with a link back, which the site shows.
"""

import html
import re
import time
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone

PAGE = "https://en.wikipedia.org/wiki/Portal:Current_events/{day.year}_{day:%B}_{day.day}?action=raw"
DAYS = 7
ATTEMPTS = 6

# Which conflict an event belongs to. The first match counts, so that Houthi
# attacks land under the Red Sea although Iran is mentioned in most of them.
CONFLICTS = {
    "red-sea": r"Yemen|Houthi|Red Sea|Bab.el.Mandeb|Taiz",
    "iran": r"\bIran|Hormuz|Persian Gulf",
    "ukraine": r"Ukrain|\bRusso-",
    "israel": r"\bIsrael|Gaza|Leban|Hezbollah|Hamas|West Bank",
    "caribbean": r"\bCuba|Venezuel",
}
WAR = "Armed conflicts and attacks"
# What has to be mentioned elsewhere, to leave out elections and court cases in those countries.
ABOUT_WAR = re.compile(
    r"\bwar\b|crisis|conflict|strikes?\b|attack|offensive|blockade|ceasefire|truce|peace|sanction|siege"
    r"|nuclear|missile|troops|military",
    re.IGNORECASE,
)
# Where the text alone may decide, when Wikipedia hasn't filed the event under a topic.
CLEAR_SECTIONS = {WAR, "International relations"}

OIL = re.compile(
    r"\boil\b|\bcrude (?:oil|export|price|shipment)|petroleum|\bOPEC|\brefiner|pipeline|Hormuz"
    r"|\btankers?\b|\bfuel (?!truck|tank)|\bgasoline\b|\bLNG\b|natural gas|gas field|\benergy (?:crisis|infrastructure|facilit)",
    re.IGNORECASE,
)
NOT_OIL = re.compile(r"(?:cooking|olive|palm|vegetable|essential) oil|(?:tanker|fuel) truck", re.IGNORECASE)
OIL_SECTIONS_LEFT_OUT = {"Sports", "Arts and culture"}
ACCIDENTS = "Disasters and accidents"  # where a tanker is usually a lorry


def fetch_news() -> dict:
    today = datetime.now(timezone.utc).date()
    events = []
    for days_ago in range(DAYS + 1):
        day = today - timedelta(days=days_ago)
        page = _download(PAGE.format(day=day))
        # Today's page may not exist yet.
        events += [event for event in parse_day(page or "", day) if event["conflict"] or event["war"] or event["oil"]]
    if not events:
        raise ValueError("no events found on Wikipedia")
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "from": f"{today - timedelta(days=DAYS)}",
        "events": events,
    }


def _download(url: str) -> str | None:
    request = urllib.request.Request(url, headers={"User-Agent": "oil-dashboard/1.0"})
    for attempt in range(1, ATTEMPTS + 1):
        time.sleep(1)  # Wikipedia limits how fast a program may ask.
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.read().decode()
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                return None
            if attempt == ATTEMPTS or exc.code not in (429, 500, 502, 503, 504):
                raise
            time.sleep(min(int(exc.headers.get("Retry-After") or 0), 30) + attempt)


def parse_day(wikitext: str, day: date) -> list[dict]:
    """The events on one day's page: nested bullets with topics above their events."""
    events, section, topics = [], "", {}
    for line in re.sub(r"<!--.*?-->", "", wikitext, flags=re.DOTALL).splitlines():
        if heading := re.fullmatch(r"\s*(?:'''|;)\s*([^'*]+?)\s*(?:''')?\s*", line):
            section, topics = heading[1], {}
            continue
        bullet = re.match(r"(\*+)\s*(.+)", line)
        if not bullet:
            continue
        depth = len(bullet[1])
        topics = {level: topic for level, topic in topics.items() if level < depth}
        text, sources = _plain_text(bullet[2])
        if sources:
            events.append({"date": f"{day}", **_classify(section, list(topics.values()), text), "text": text, "sources": sources})
        elif text:
            topics[depth] = text
    return events


def _plain_text(wikitext: str) -> tuple[str, list[dict]]:
    """The sentence without markup, and the reports it links to."""
    text = re.sub(r"<ref.*?(?:</ref>|/>)|<[^>]+>|\{\{[^{}]*\}\}", "", wikitext)
    text = re.sub(r"\[\[(?:[^|\[\]]*\|)?([^\[\]]*)\]\]", r"\1", text)
    text = html.unescape(re.sub(r"'{2,}", "", text))
    links = re.findall(r"\[(https?://[^\s\]]+)\s*([^\]]*)\]", text)
    sources = [{"name": label.strip(" ()") or "Source", "url": url} for url, label in links]
    text = re.sub(r"\[https?://[^\]]*\]", "", text)
    return re.sub(r"\s+", " ", text).strip(), sources


def _classify(section: str, topics: list[str], text: str) -> dict:
    def find(where: str) -> str | None:
        return next((name for name, words in CONFLICTS.items() if re.search(words, where)), None)

    # The most specific topic decides: "Middle Eastern crisis > Gaza war" is about Gaza.
    conflict = next((name for topic in reversed(topics) if (name := find(topic))), None)
    if conflict is None and section in CLEAR_SECTIONS and (not topics or topics == ["Middle Eastern crisis"]):
        conflict = find(text)
    topic = topics[-1] if topics else ""
    if section != WAR and not ABOUT_WAR.search(f"{topic} {text}"):
        conflict = None

    about_oil = NOT_OIL.sub("", f"{topic} {text}")
    if section == ACCIDENTS:
        about_oil = re.sub("tanker", "", about_oil, flags=re.IGNORECASE)
    return {
        "topic": topic,
        # The war as a whole, for the list of other wars: "Sudanese civil war".
        "group": topics[0].split(", ")[0] if topics else "",
        "conflict": conflict,
        "war": section == WAR,
        "oil": section not in OIL_SECTIONS_LEFT_OUT and bool(OIL.search(about_oil)),
    }
