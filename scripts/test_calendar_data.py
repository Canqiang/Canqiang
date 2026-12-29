import json
import unittest
from datetime import date, timedelta
from unittest.mock import Mock, patch

from calendar_data import write_calendar


def sample():
    # Cells grouped by weekday, labels in reverse date order.
    start = date(2025, 12, 28)
    days = range(367)
    cells = "".join(
        f'<td id="day{i}" data-level="{4 if i==366 else int(i==1)}" data-date="{start + timedelta(days=i)}"></td>'
        for i in sorted(days, key=lambda n: n % 7)
    )
    counts = {1: "1 contribution", 366: "1,200 contributions"}
    labels = "".join(
        f'<tool-tip for="day{i}">{counts.get(i, "No contributions")} on day {i}.</tool-tip>'
        for i in reversed(days)
    )
    return f"""
    <h2 id="js-contribution-activity-description">1,201 contributions
        in the last year</h2>
    <div data-graph-url="/users/Canqiang/contributions"
         data-from="{start} 00:00:00 UTC" data-to="2026-12-29 23:59:59 UTC">
        <table>{cells}{labels}</table>
    </div>"""


class CalendarTests(unittest.TestCase):
    def test_dates_and_tooltips_are_joined_by_id(self):
        output = Mock()
        with patch("calendar_data.fetch", return_value=sample()):
            write_calendar(output)
        self.assertEqual(json.loads(output.write_text.call_args.args[0]), {
            "start": "2025-12-28", "end": "2026-12-29", "total": 1201,
            "levels": [0, 1] + [0] * 364 + [4],
            "counts": [0, 1] + [0] * 364 + [1200],
        })

    def test_invalid_pages_never_overwrite_output(self):
        html = sample()
        for case, page in {
            "empty": "",
            "error": "<h2>Sign in</h2>",
            "truncated": html.split("</table>")[0],
            "missing day": html.replace('data-date="2026-03-12"', ""),
            "duplicate date": html.replace("2026-03-12", "2026-03-11"),
            "missing zero": html.replace('for="day0"', 'for="unused"'),
            "invalid count": html.replace("No contributions", "Unavailable", 1),
            "wrong level": html.replace('data-level="4"', 'data-level="0"'),
            "invalid level": html.replace('data-level="1"', 'data-level="5"'),
            "wrong total": html.replace("1,201", "1,202"),
        }.items():
            with self.subTest(case=case), patch("calendar_data.fetch", return_value=page):
                output = Mock()
                with self.assertRaises(ValueError):
                    write_calendar(output)
                output.write_text.assert_not_called()
