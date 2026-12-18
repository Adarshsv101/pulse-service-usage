# Pulse · Service overview

An operations dashboard for eight services, October 1–30, 2026.

**Start with search.** Its error rate rose from 0.84% on October 17–23 to 2.70% on October 24–30. On October 30 alone, 9,911 of 276,439 requests failed and p95 reached 1,389 ms. I'd check search deployments and dependencies around October 21, when errors and latency began climbing together. The data doesn't identify a cause.

## Run locally

Use Node.js 20 or newer. From the project root, run `node server.js` and open [localhost:3000](http://localhost:3000). There are no packages to install. Set `PORT` to change the port.

- `npm test` runs the tests with Node's built-in test runner.
- `GET /api/usage.json` returns the cleaned rows, dates, services and data quality notes.
- `npm run build` writes a static copy to `dist/` for GitHub Pages. The hosted demo reads a snapshot of the same API response. Run the Node server for the API itself.

## How to use it

Start with request volume, the share of requests that failed and recorded spend. Select **Inspect search** to isolate that service. Switch the daily chart between error rate, requests and spend. Hover or use the left and right arrow keys for a specific date.

Service and date filters apply to the whole page and the CSV download. The search box narrows just the table by service or region. The table is ordered by error rate. Its p95 column uses the last selected day's measurement because daily percentiles can't be combined into a period percentile from these records.

## Decisions and assumptions

- Error rate is total errors divided by total requests. This weights high-traffic days correctly. With no requests the rate is unknown.
- The alert compares the latest seven selected days with the preceding seven. For shorter ranges it uses two equal windows and ignores an extra oldest day. It flags the largest increase of at least 0.5 percentage points and skips incomplete windows. The threshold is a triage heuristic.
- `data.js` keeps the original JSON untouched. It normalizes service names and expects one row per service, region and day. The supplied data has one region per service.
- The October 12 payments row appears twice. Count it once.
- October 19 has both `payments-api` and `Payments-API` with conflicting measurements. Keep the canonical lowercase row. Exclude the 588,035-request variant and flag it. Web-gateway is missing that day and the volume looks plausible for it, but the label alone cannot confirm ownership.
- Missing latency on October 5 and 15 stays blank. Other fields still count. Exclude the October 9 search cost of −$130.28 until its meaning is confirmed. Sum valid costs in cents.
- This leaves 239 of 240 service days and 238 cost readings. The default totals are 44,229,319 requests, 167,518 errors (0.38%) and $16,713.25 in recorded spend. Missing values appear as gaps or dashes.

## Structure and checks

The server loads the fixed file once. The browser filters the small response in memory. `public/metrics.js` contains the aggregation and comparison logic shared by the UI and tests. `test/usage.test.js` covers duplicates, conflicting labels, missing readings, weighted rates, comparison windows and the October fixture.

I used Codex to build the page and check the API and UI in Chromium. A useful manual check is to select web-gateway on October 19 alone. It should show unavailable values and disable export. Selecting search for the last seven days should give 2.70%.

## What I'd change

I would agree on an error budget with each service owner and use it to prioritize alerts. A fixed percentage-point threshold can miss a meaningful regression on a normally very reliable service.
