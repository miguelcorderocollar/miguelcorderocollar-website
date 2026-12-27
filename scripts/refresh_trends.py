#!/usr/bin/env python3
"""Refresh every Google Trends series on the trends page in one go.

  refresh_trends.py collector          Print a script to run on trends.google.com while signed in.
  refresh_trends.py apply FILE         Check the collected JSON and update trends-data.json.

The collector opens each signal's Explore page in a frame and reads the values
the chart publishes in its accessibility labels. It downloads nothing and calls
no private endpoint. See docs/google-trends-refresh.md.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import date
from pathlib import Path
from urllib.parse import parse_qs, quote, urlsplit

DATA = Path(__file__).resolve().parent.parent / "trends" / "trends-data.json"
MIN_CORRELATION = 0.8

COLLECTOR = r"""(() => {
  const jobs = __JOBS__, until = '__UNTIL__', at_once = 4, timeout = 45000;
  const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const shown = iso => { const [y, m, d] = iso.split('-').map(Number); return `${months[m - 1]} ${d}, ${y}`; };
  const state = window.__trends = { done: false, until, signals: {}, errors: {} };
  function read(doc, job) {
    const labels = [...doc.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label'));
    const filters = `Worldwide, ${shown(job.start)} - ${shown(until)}, Change filters`;
    if (!labels.includes(filters)) return null;
    const points = labels.map(l => l.match(/^([A-Z][a-z]{2}) (\d{4}), (.+): (<?\d+)(, .*partial data.*)?$/)).filter(Boolean);
    if (!points.length) return null;
    const index = p => Number(p[2]) * 12 + months.indexOf(p[1]);
    const first = index(points[0]);
    if (points.some((p, i) => index(p) !== first + i)) throw Error('months are not consecutive');
    const values = points.map(p => p[4].startsWith('<') ? 0 : Number(p[4]));
    return {
      name: points[0][3], from: job.start,
      start: `${points[0][2]}-${String(first % 12 + 1).padStart(2, '0')}`,
      values, partialLast: Boolean(points.at(-1)[5]),
      check: values.reduce((total, v, i) => total + (i + 1) * v, 0),
    };
  }
  async function collect(job) {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;inset:0;width:1200px;height:900px;z-index:99999';
    frame.src = `/explore?q=${encodeURIComponent(job.q)}&date=${job.start}%20${until}&geo=Worldwide&hl=en-US`;
    document.body.append(frame);
    try {
      let last = '';
      for (const end = Date.now() + timeout; Date.now() < end;) {
        await wait(700);
        const result = frame.contentDocument && read(frame.contentDocument, job);
        const now = JSON.stringify(result);
        if (result && now === last) { state.signals[job.id] = result; return; }
        last = now;
      }
      throw Error('no chart appeared: check that you are signed in and that Google is not asking for anything');
    } catch (error) { state.errors[job.id] = error.message; } finally { frame.remove(); }
  }
  const queue = [...jobs];
  // Stop early if Google refuses, rather than keep asking.
  const worker = async () => { while (queue.length && Object.keys(state.errors).length < 3) await collect(queue.shift()); };
  Promise.all(Array.from({ length: at_once }, worker)).then(() => {
    for (const job of queue) state.errors[job.id] = 'skipped after repeated failures';
    state.done = true;
    console.log(JSON.stringify(state));
  });
  return `Reading ${jobs.length} charts. The JSON is logged when done, and kept in window.__trends.`;
})()"""


def load() -> dict:
    return json.loads(DATA.read_text(encoding="utf-8"))


def query(signal: dict) -> str:
    return parse_qs(urlsplit(signal["sourceUrl"]).query)["q"][0]


def window_start(signal: dict) -> str:
    """Keep a custom start; replace a relative range with three months before the marker."""
    first = signal["dateRange"].split()[0]
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", first):
        return first
    year, month, _ = map(int, signal["personalInterestDate"].split("-"))
    index = year * 12 + month - 1 - 3
    return f"{index // 12}-{index % 12 + 1:02d}-01"


def month_index(month: str) -> int:
    year, number = map(int, month.split("-")[:2])
    return year * 12 + number - 1


def correlation(old: dict, new: dict) -> float | None:
    """Compare shape over shared months: Google rescales, so levels may differ."""
    def by_month(series: dict) -> dict[int, int]:
        return {month_index(series["start"]) + i: v for i, v in enumerate(series["values"])}

    a, b = by_month(old), by_month(new)
    shared = sorted(a.keys() & b.keys())[:-1]  # the old last month was partial
    if len(shared) < 3:
        return None
    x, y = [a[m] for m in shared], [b[m] for m in shared]
    mx, my = sum(x) / len(x), sum(y) / len(y)
    vx, vy = sum((v - mx) ** 2 for v in x), sum((v - my) ** 2 for v in y)
    if not vx or not vy:
        return None
    return sum((p - mx) * (q - my) for p, q in zip(x, y)) / (vx * vy) ** 0.5


def problems(signal: dict, new: dict, until: str) -> list[str]:
    found, values = [], new["values"]
    if new["check"] != sum((i + 1) * v for i, v in enumerate(values)):
        found.append("checksum does not match: the values changed while being copied")
    if new["from"] != window_start(signal):
        found.append(f"window starts {new['from']}, expected {window_start(signal)}")
    if signal["queryType"] == "term" and new["name"].casefold() != signal["query"].casefold():
        found.append(f"chart is for {new['name']!r}")
    if not all(type(v) is int and 0 <= v <= 100 for v in values) or max(values) != 100:
        found.append("values are not a 0 to 100 series that peaks at 100")
    if month_index(new["start"]) + len(values) - 1 != month_index(until):
        found.append(f"series does not end in {until[:7]}")
    if not 0 <= month_index(new["from"]) - month_index(new["start"]) <= 1:
        found.append(f"series starts {new['start']}, expected {new['from'][:7]}")
    return found


def replace_once(pattern: str, replacement: str, text: str) -> str:
    text, count = re.subn(pattern, lambda _: replacement, text, count=1, flags=re.S)
    if count != 1:
        raise ValueError(f"trends-data.json has an unexpected layout near {pattern!r}")
    return text


def rewrite(block: str, signal: dict, new: dict, until: str) -> str:
    """Edit the text in place, so prose and formatting stay out of the diff."""
    values = new["values"]
    url = f"https://trends.google.com/explore?q={quote(query(signal), safe='')}&date={new['from']}%20{until}&geo=Worldwide"
    for pattern, replacement in (
        (r'"dateRange": "[^"]*"', f'"dateRange": "{new["from"]} {until}"'),
        (r'"sourceUrl": "[^"]*"', f'"sourceUrl": "{url}"'),
        (r'"start": "[^"]*"', f'"start": "{new["start"]}"'),
        (r'"values": \[.*?\]', f'"values": {json.dumps(values)}'),
        (r'"partialLast": (?:true|false)', f'"partialLast": {str(new["partialLast"]).lower()}'),
    ):
        block = replace_once(pattern, replacement, block)
    return block


def apply(path: Path, allow_changed: set[str]) -> int:
    data, collected = load(), json.loads(path.read_text(encoding="utf-8"))
    until, failed = collected["until"], False
    if not data["retrievedAt"] <= until <= date.today().isoformat():
        sys.exit(f"Collected date {until} is older than the snapshot or in the future")
    text = DATA.read_text(encoding="utf-8")
    for signal in data["signals"]:
        name, new = signal["id"], collected["signals"].get(signal["id"])
        if new is None:
            print(f"FAIL {name}: {collected['errors'].get(name, 'not collected')}")
            failed = True
            continue
        found = problems(signal, new, until)
        match = correlation(signal["series"], new)
        if match is not None and match < MIN_CORRELATION and name not in allow_changed:
            found.append(f"shape differs from the last snapshot (correlation {match:.2f}); "
                         f"check the chart, then pass --allow-changed {name}")
        failed |= bool(found)
        print(f"{'FAIL' if found else 'ok  '} {name}: {len(signal['series']['values'])} to {len(new['values'])} months, "
              f"correlation {'n/a' if match is None else f'{match:.2f}'}{''.join('; ' + f for f in found)}")
        begin = text.index(f'"id": "{name}"')
        following = re.compile(r'"id": "').search(text, begin + 1)
        end = following.start() if following else len(text)
        text = text[:begin] + rewrite(text[begin:end], signal, new, until) + text[end:]
    if failed:
        print("Nothing written.")
        return 1
    text = replace_once(r'"retrievedAt": "[^"]*"', f'"retrievedAt": "{until}"', text)
    json.loads(text)
    DATA.write_text(text, encoding="utf-8")
    print(f"Updated {len(data['signals'])} signals to {until}.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("collector")
    apply_parser = commands.add_parser("apply")
    apply_parser.add_argument("file", type=Path)
    apply_parser.add_argument("--allow-changed", action="append", default=[], metavar="ID")
    args = parser.parse_args()
    if args.command == "apply":
        return apply(args.file, set(args.allow_changed))
    jobs = [{"id": s["id"], "q": query(s), "start": window_start(s)} for s in load()["signals"]]
    print(COLLECTOR.replace("__JOBS__", json.dumps(jobs, ensure_ascii=False)).replace("__UNTIL__", date.today().isoformat()))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
