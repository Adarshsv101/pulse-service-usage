import { readFileSync } from 'node:fs'

// A row represents one day for a service in a region.
// Prefer the canonical spelling in a conflict, independent of file order.
export function clean(input) {
  const unique = new Map()
  const issues = []
  for (const raw of input) {
    const { date, region } = raw
    const service = raw.service.trim().toLowerCase()
    const key = [date, service, region].join('/')
    const previous = unique.get(key)
    if (!previous) {
      unique.set(key, raw)
      continue
    }

    const duplicate = ['requests', 'errors', 'p95_ms', 'cost_usd']
      .every(field => previous[field] === raw[field])
    const keep = raw.service === service && previous.service !== service ? raw : previous
    unique.set(key, keep)
    const skipped = keep === raw ? previous : raw
    issues.push({ date, service, note: duplicate
      ? 'Counted one copy of an identical record.'
      : `Excluded a conflicting “${skipped.service}” record (${skipped.requests.toLocaleString('en-US')} requests). Kept “${keep.service}”.` })
  }

  const rows = []
  for (const raw of unique.values()) {
    const service = raw.service.trim().toLowerCase()
    const { date, p95_ms, cost_usd } = raw
    if (p95_ms == null) issues.push({ date, service, note: 'Latency missing. Other measurements included.' })
    if (cost_usd < 0) issues.push({ date, service, note: `Excluded −$${Math.abs(cost_usd).toFixed(2)} from spend pending confirmation of a credit.` })
    rows.push({ ...raw, service, cost_usd: cost_usd < 0 ? null : cost_usd })
  }
  const services = [...new Set(rows.map(r => r.service))].sort()
  const dates = [...new Set(rows.map(r => r.date))].sort()
  for (const date of dates) {
    for (const service of services) {
      if (!rows.some(r => r.date === date && r.service === service)) {
        issues.push({ date, service, note: 'No record. Left a gap in the series.' })
      }
    }
  }
  issues.sort((a,b) => a.date.localeCompare(b.date))
  return { rows, services, dates, issues }
}

export function loadUsage() {
  return clean(JSON.parse(readFileSync(new URL('./service-usage.json', import.meta.url), 'utf8')))
}
