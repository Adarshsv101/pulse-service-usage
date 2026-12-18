import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clean, loadUsage } from '../data.js'
import { daily, summarize, deterioration } from '../public/metrics.js'

const base = {
  date: '2026-10-01', service: 'search', region: 'ap-southeast-1',
  requests: 100, errors: 1, p95_ms: 225, cost_usd: 3.12
}

test('exact duplicates count once, separate regions remain distinct', () => {
  const { rows } = clean([base, { ...base }, { ...base, region: 'eu-west-1' }])
  assert.equal(rows.length, 2)
  assert.equal(summarize(rows).requests, 200)
})

test('a conflicting case variant cannot displace the canonical record', () => {
  const conflict = { ...base, service: 'Search', requests: 800 }
  for (const input of [[base,conflict], [conflict,base]]) {
    const { rows, issues } = clean(input)
    assert.deepEqual(rows, [base])
    assert.equal(issues.length, 1)
  }
})

test('missing fields stay unknown and do not remove valid measurements', () => {
  const { rows } = clean([{ ...base, p95_ms: null, cost_usd: -12 }])
  assert.equal(rows[0].p95_ms, null)
  assert.equal(summarize(rows).cost, null)
  assert.equal(summarize(rows).errors, 1)
  assert.equal(daily(rows, [base.date, '2026-10-02'])[1].requests, null)
})

test('error rate weights requests and money sums in cents', () => {
  const summary = summarize([base, { ...base, errors: 19, requests: 900, cost_usd: 1.23 }])
  assert.equal(summary.rate, 2)
  assert.equal(summary.cost, 4.35)
  assert.equal(summarize([{ ...base, requests: 0, errors: 0 }]).rate, null)
})

test('the comparison requires complete, adjacent windows', () => {
  const dates = ['2026-10-01','2026-10-02','2026-10-03','2026-10-04']
  const rows = dates.map((date, i) => ({ ...base, date, errors: i < 2 ? 1 : 3 }))
  assert.equal(deterioration(rows, dates).change, 2)
  assert.equal(deterioration(rows.slice(1), dates), null)
  assert.equal(deterioration(rows, dates.slice(0,1)), null)
  assert.equal(deterioration(rows, dates.slice(0,2)), null)
})

test('October fixture has eight services and search is deteriorating', () => {
  const { rows, services, dates } = loadUsage()
  assert.equal(services.length, 8)
  assert.equal(dates.length, 30)
  assert.equal(rows.length, 239)
  const alert = deterioration(rows, dates)
  assert.equal(alert.service, 'search')
  assert.equal(alert.last[0], '2026-10-24')
  assert.equal(rows.find(r => r.date === '2026-10-30' && r.service === 'search').p95_ms, 1389)
})
