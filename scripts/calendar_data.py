"""Fetch Canqiang's public GitHub contribution calendar without authentication."""

import argparse
import json
import re
import ssl
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen

ENDPOINT = "/users/Canqiang/contributions"


class Calendar(HTMLParser):
    def __init__(self):
        super().__init__()
        self.bounds = None
        self.days = {}
        self.levels = {}
        self.labels = {}
        self.table_closed = False
        self.capture = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("data-graph-url") == ENDPOINT:
            self.bounds = tuple(
                date.fromisoformat(attrs[key][:10]) for key in ("data-from", "data-to")
            )
        if tag == "td" and "data-date" in attrs:
            key = attrs["id"]
            if key in self.days:
                raise ValueError("Duplicate calendar cell")
            self.days[key] = date.fromisoformat(attrs["data-date"])
            self.levels[key] = int(attrs["data-level"])
        if tag == "h2" and attrs.get("id") == "js-contribution-activity-description":
            self.capture = "heading"
        elif tag == "tool-tip" and "for" in attrs:
            self.capture = attrs["for"]
        else:
            return
        if self.capture in self.labels:
            raise ValueError("Duplicate calendar label")
        self.labels[self.capture] = ""

    def handle_data(self, data):
        if self.capture:
            self.labels[self.capture] += data

    def handle_endtag(self, tag):
        if tag in ("h2", "tool-tip"):
            self.capture = None
        if tag == "table" and self.days:
            self.table_closed = True

    def result(self):
        heading = " ".join(self.labels.get("heading", "").split())
        title = re.fullmatch(r"([\d,]+) contributions? in the last year", heading)
        if not title or not self.bounds or not self.table_closed:
            raise ValueError("Missing or truncated GitHub annual calendar")
        total = int(title[1].replace(",", ""))
        start, end = self.bounds
        length = (end - start).days + 1
        if start.weekday() != 6 or not 365 <= length <= 372 or len(self.days) != length:
            raise ValueError("Incomplete annual calendar")

        counts, levels = [], []
        for key, day in sorted(self.days.items(), key=lambda item: item[1]):
            if (day - start).days != len(counts):
                raise ValueError(f"Unexpected calendar date {day}")
            label = re.match(r"(No|[\d,]+) contributions? on ", self.labels.get(key, "").strip())
            if not label:
                raise ValueError(f"Missing or invalid contribution count for {day}")
            counts.append(0 if label[1] == "No" else int(label[1].replace(",", "")))
            level = self.levels[key]
            if not 0 <= level <= 4 or bool(level) != bool(counts[-1]):
                raise ValueError(f"Unexpected intensity for {day}")
            levels.append(level)
        if sum(counts) != total:
            raise ValueError("Daily counts disagree with GitHub's annual total")
        return dict(start=start.isoformat(), end=end.isoformat(), total=total, counts=counts, levels=levels)


def fetch():
    request = Request("https://github.com" + ENDPOINT, headers={"Accept-Language": "en-US"})
    context = ssl.create_default_context()
    # Some macOS Python installs omit the OpenSSL CA bundle.
    if not context.cert_store_stats()["x509_ca"] and Path("/etc/ssl/cert.pem").exists():
        context.load_verify_locations("/etc/ssl/cert.pem")
    with urlopen(request, timeout=30, context=context) as response:
        return response.read().decode("utf-8")


def write_calendar(output):
    calendar = Calendar()
    calendar.feed(fetch())
    calendar.close()
    data = calendar.result()
    output.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    write_calendar(parser.parse_args().output)
