# Refreshing the trends page

The `/trends/` page is a static snapshot. Google Trends values are normalized search interest from 0 to 100, not search counts or stock prices. The JSON keeps the exact Explore URL beside every series so a future refresh can be checked against the same filters. Each signal should have a `personalInterestDate` and `personalInterestLabel`, plus a concise neutral `aboutMarkdown` description with a useful source link for the About this topic popup. Optional `contextMarkdown` fields hold the personal story shown by a card’s Info button. Follow the [Trends description writing guide](trends-descriptions.md) when writing either field. A `displayUntil` field can intentionally shorten a chart when the useful story ends before the source window; the chart ends at that cutoff.

Google’s supported workflow is browser-based. A signal can also use an optional
`personalInterestEndDate` and `endMarkerLabel` to show when an interest period ended;
the chart renders the period before and after that window more softly.

Optional `aboutMarkdown` fields can hold a short plain-language explanation and a
small bullet list of links for the question-mark button on each card. The
`contextMarkdown` field is reserved for the personal story shown by the Info
button.

An optional `milestones` list marks more moments between the start and the end, each
with a `date` and a `label` of one or two words. Keep them in date order, and to about
three, so the chart stays readable. A label that would run into another one stays hidden
until the reader reaches its marker.

### Date-window rule

When a signal has a known personal start date, do not leave Google Trends on the
relative `today 5-y` range. Use the visible date control and enter a custom range
instead. Set the first date to at least three full months before
`personalInterestDate`, and set the last date to the current date. The extra lead-in
keeps the chart from beginning exactly at the personal marker and gives the reader
some context before it.

After entering the dates, verify the rendered range on the page before downloading
the CSV. Keep that same custom range in `dateRange` and `sourceUrl`, and make
`series.start` match the first month in the export. Google may align a monthly
export to the adjacent month before the entered boundary; keep that point rather
than trimming it away. For example, a personal start of `2021-03-01` should use a
chart beginning no later than `2020-12-01`.

### Refresh every signal

Explore needs a Google sign-in, so the values are read in a browser that is already
signed in. One script reads every chart in about two minutes. It uses the values the
chart publishes in its accessibility labels, so there are no files to download.

1. Run `python3 scripts/refresh_trends.py collector` to print the script. It takes the
   queries and start dates from `trends/trends-data.json` and ends every range today.
2. Open <https://trends.google.com/explore?hl=en-US> while signed in and run the script
   in the browser console. An agent can run it through the Claude in Chrome extension.
3. Save the JSON it logs when it finishes. It is also in `window.__trends`. The
   extension cuts strings at 1,000 characters, so an agent should read one string per
   signal: `Object.entries(__trends.signals).map(s => JSON.stringify(s))`.
4. Run `python3 scripts/refresh_trends.py apply FILE`. It updates the values, ranges,
   source URLs, `partialLast` and `retrievedAt`, and leaves the written text alone.

`apply` writes nothing unless every signal passes. It checks the query, the range, the
0 to 100 scale, a checksum of the values, and that the shape matches the last snapshot.
If a shape really changed, look at the chart and pass `--allow-changed ID`. If Google
shows a CAPTCHA or refuses requests, stop and try again later.

A new signal needs its entry in the JSON first, with a placeholder series.

To refresh one signal by hand, open its `sourceUrl`, check the filters, use the chart’s
`Download CSV` control and convert it with
`python3 scripts/parse_google_trends_csv.py export.csv --query Tesla --url 'EXACT_URL'`.

Google’s official Trends API is currently an alpha program with limited access. The page therefore does not call undocumented widget endpoints from the browser. See the reusable `google-trends` skill in the local Codex skills directory for URL parameters, the compact series format, and the reasons not to compare separately scaled requests numerically.

Sources:

- [Export, embed, and cite Trends data](https://support.google.com/trends/answer/4365538)
- [Compare search terms and topics](https://support.google.com/trends/answer/17309543)
- [Google Trends API](https://developers.google.com/search/apis/trends)
