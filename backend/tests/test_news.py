import json
from datetime import date

import pytest

import conflict_news
import snapshot_news
from conflict_news import parse_day
from odds import read_chances
from straits import STRAITS, build_straits

PAGE = """{{Current events|year=2026|month=12|day=28|top=yes}}
<!-- All news items below this line -->
'''Armed conflicts and attacks'''
*[[Middle Eastern crisis (2023–present)|Middle Eastern crisis]]
**[[2026 Iran war]]
***[[2026 Strait of Hormuz crisis]]
****A [[tanker (ship)|tanker]] is hit in the ''Strait of Hormuz''. [https://example.com/a (''The Paper'')] [https://example.com/b (AFP via [[Reuters]])]
**[[Yemeni civil war (2014–present)|Yemeni civil war]]
***The Iran-backed [[Houthis]] fire at [[Aden]]. [https://example.com/c (AP)]
*[[Sudanese civil war (2023–present)|Sudanese civil war]], [[Amhara war]]
** [[2026 Blue Nile campaign]]
***Fighting &amp; shelling near [[Gallabat]].<ref>x</ref> [https://example.com/d (AP)]
***A claim without a source.

'''Disasters and accidents'''
*A tanker overturns in [[Lagos]]. [https://example.com/e (AP)]
*A fire breaks out at a [[Oil refinery|refinery]] in [[Texas]]. [https://example.com/f (AP)]

'''Politics and elections'''
*[[2026 Israeli legislative election]]
**A new government is sworn in. [https://example.com/g (AP)]
<!-- * [[Hidden]] [https://example.com/h (AP)] -->
<!-- All news items above this line -->
"""


def test_events_are_read_with_their_topics_and_sources():
    events = parse_day(PAGE, date(2026, 12, 28))
    assert events[0] == {
        "date": "2026-12-28",
        "topic": "2026 Strait of Hormuz crisis",
        "group": "Middle Eastern crisis",
        "conflict": "iran",
        "war": True,
        "oil": True,
        "text": "A tanker is hit in the Strait of Hormuz.",
        "sources": [
            {"name": "The Paper", "url": "https://example.com/a"},
            {"name": "AFP via Reuters", "url": "https://example.com/b"},
        ],
    }
    assert [event["sources"][-1]["url"][-1] for event in events] == list("bcdefg")
    assert events[2]["text"] == "Fighting & shelling near Gallabat."
    assert (events[2]["group"], events[2]["topic"]) == ("Sudanese civil war", "2026 Blue Nile campaign")


def test_events_are_sorted_by_conflict_and_oil():
    events = {event["sources"][-1]["url"][-1]: event for event in parse_day(PAGE, date(2026, 12, 28))}
    # The Red Sea, although the text mentions Iran.
    assert events["c"]["conflict"] == "red-sea"
    assert events["d"]["conflict"] is None and events["d"]["war"]
    # A lorry isn't oil news; a refinery is.
    assert not events["e"]["oil"] and events["f"]["oil"]
    # An election isn't war news.
    assert events["g"]["conflict"] is None and not events["g"]["war"]


def test_a_week_without_todays_page_still_works(monkeypatch):
    pages = iter([None, *[PAGE] * conflict_news.DAYS])
    monkeypatch.setattr(conflict_news, "_download", lambda _: next(pages))
    events = conflict_news.fetch_news()["events"]
    assert len({event["date"] for event in events}) == conflict_news.DAYS
    assert all(event["conflict"] or event["war"] or event["oil"] for event in events)


def question(title: str, ends: str, *markets) -> dict:
    fields = ("groupItemTitle", "yes", "spread", "closed")
    rows = [dict(zip(fields, market)) for market in markets]
    return {"title": title, "endDate": ends, "markets": [{**row, "outcomePrices": [row["yes"], "0"]} for row in rows]}


def test_chances_are_read_for_dates_that_are_still_ahead():
    events = [
        question(
            "Russia x Ukraine Ceasefire by...?", "2028-01-01T04:59:00Z",
            ("December 31", "0.004", 0.001, False),  # 2027: the event ends then
            ("January 2, 2027", "0.01", 0.01, False),  # almost over
            ("March 31, 2027", "0.105", 0.01, False),
            ("June 30, 2027", "0.5", 1, False),  # nobody trades it
            ("April 30, 2027", "0.3", 0.01, True),  # settled
        ),
        question("Russia x Ukraine Ceasefire by...?", "2027-04-01T00:00:00Z", ("February 28", "0.08", 0.01, False)),
        question("Will a Russia x Ukraine Ceasefire by 2030 last?", "2030-01-01T00:00:00Z", ("May 1, 2027", "0.9", 0.01, False)),
    ]
    assert read_chances(events, "Russia x Ukraine Ceasefire by", date(2026, 12, 29)) == [
        {"date": "2027-02-28", "percent": 8.0},
        {"date": "2027-03-31", "percent": 10.5},
        {"date": "2027-12-31", "percent": 0.4},
    ]


def test_only_the_nearest_dates_and_the_last_are_kept():
    months = ["January", "February", "March", "April", "May", "June"]
    event = question("Peace by...?", "2027-07-01T00:00:00Z", *[(f"{month} 28, 2027", "0.1", 0.01, False) for month in months])
    chances = read_chances([event], "Peace by", date(2026, 12, 29))
    assert [chance["date"][5:7] for chance in chances] == ["01", "02", "03", "06"]


def test_tankers_are_averaged_by_week_and_compared_with_2023():
    rows = ["date,portname,n_tanker"]
    for name in STRAITS.values():
        rows += [f"2023/{month:02}/{day:02},{name},50" for month in range(1, 13) for day in range(1, 29)]
        rows += [f"2024/01/{day:02},{name},{10 if day > 14 else 20}" for day in range(1, 22)]
    result = build_straits("\n".join(rows))
    assert result["until"] == "2024-01-21"
    hormuz = result["straits"][0]
    assert hormuz["id"] == "hormuz" and hormuz["usual"] == 50.0
    assert hormuz["weeks"][-2:] == [{"date": "2024-01-14", "tankers": 20.0}, {"date": "2024-01-21", "tankers": 10.0}]


def test_one_failing_source_does_not_stop_the_other(tmp_path, monkeypatch):
    def fail():
        raise OSError("no answer")

    monkeypatch.setattr("sys.argv", ["snapshot_news.py", "--out", str(tmp_path)])
    monkeypatch.setattr(snapshot_news, "FILES", {"news.json": fail, "odds.json": lambda: {"questions": []}})
    snapshot_news.main()
    assert [path.name for path in tmp_path.iterdir()] == ["odds.json"]
    assert json.loads((tmp_path / "odds.json").read_text()) == {"questions": []}

    monkeypatch.setattr(snapshot_news, "FILES", {"news.json": fail})
    with pytest.raises(SystemExit):
        snapshot_news.main()
