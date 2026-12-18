export function summarize(rows) {
  const requests = rows.reduce((sum, r) => sum + r.requests, 0)
  const errors = rows.reduce((sum, r) => sum + r.errors, 0)
  const priced = rows.filter(r => r.cost_usd != null)
  const cents = priced.reduce((sum, r) => sum + Math.round(r.cost_usd * 100), 0)
  return {
    requests: rows.length ? requests : null,
    errors: rows.length ? errors : null,
    rate: requests ? 100 * errors / requests : null,
    cost: priced.length ? cents / 100 : null
  }
}

export function daily(rows, dates) {
  return dates.map(date => ({ date, ...summarize(rows.filter(r => r.date === date)) }))
}

// Compare adjacent windows within the selection. Suppress incomplete comparisons.
export function deterioration(rows, dates) {
  const days = Math.min(7, Math.floor(dates.length / 2))
  if (!days) return null
  const last = dates.slice(-days)
  const prior = dates.slice(-2 * days, -days)
  let worst = null
  for (const service of new Set(rows.map(r => r.service))) {
    const group = rows.filter(r => r.service === service)
    const windowRate = window => {
      const subset = group.filter(r => window.includes(r.date))
      if (new Set(subset.map(r => r.date)).size !== days) return null
      return summarize(subset).rate
    }
    const before = windowRate(prior)
    const after = windowRate(last)
    if (before == null || after == null) continue
    const change = after - before
    if (change >= 0.5 && (!worst || change > worst.change)) {
      worst = { service, before, after, change, prior, last }
    }
  }
  return worst
}
