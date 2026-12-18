import { daily, summarize, deterioration } from './metrics.js'

const $ = id => document.getElementById(id)
const icons = {
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 11v5 M12 7v.5',
  download: 'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
  down: 'm6 9 6 6 6-6',
  layers: 'm2 7 10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  calendar: 'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16',
  requests: 'M2 12h5l3-9 4 18 3-9h5',
  rate: 'M12 3 1.8 20h20.4z M12 9v4m0 3v.2',
  cost: 'M12 2v20 M18 6H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H6',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  close: 'M6 6l12 12M18 6 6 18',
  server: 'M3 4h18v6H3z M3 14h18v6H3z M7 7h1m-1 10h1'
}
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(el => el.outerHTML = icon(el.dataset.icon))

const labels = { requests: 'Total requests', rate: 'Error rate', cost: 'Total cost' }
const colors = { requests: '#6949ec', rate: '#ea5267', cost: '#039e87' }
const number = n => n.toLocaleString('en-US')
const money = n => n.toLocaleString('en-US', {style: 'currency', currency: 'USD'})
const percent = n => n.toFixed(2) + '%'
const format = (key, n) => n == null ? '—' : ({ requests: number, rate: percent, cost: money })[key](n)
const shortDate = date => new Date(date).toLocaleDateString('en-US', { timeZone:'UTC', day:'numeric', month:'short' })
function rangeLabel(dates) {
  const a = dates[0], b = dates.at(-1)
  if (a === b) return shortDate(a)
  return shortDate(a) + ' – ' + (a.slice(0,7) === b.slice(0,7) ? Number(b.slice(-2)) : shortDate(b))
}

let data, dates, rows, series
let metric = 'rate'
let point = 0

function render() {
  const service = $('service').value
  rows = data.rows.filter(r => dates.includes(r.date) && (!service || r.service === service))
  series = daily(rows, dates)
  $('range').textContent = rangeLabel(dates) + ', ' + dates.at(-1).slice(0,4)
  $('export').disabled = !rows.length
  const expected = dates.length * (service ? 1 : data.services.length)
  const costs = rows.filter(r => r.cost_usd != null).length
  $('coverage').textContent = `${rows.length} of ${expected} service days reported · ${costs} with cost data`
  const total = summarize(rows)
  $('cards').innerHTML = Object.keys(labels).map(key => {
    const value = format(key, total[key])
    const details = {
      requests: `${rows.length} of ${expected} service days`,
      rate: total.errors == null ? 'No data' : number(total.errors) + ' errors',
      cost: costs < expected ? `USD · ${costs} of ${expected} service days` : 'USD'
    }
    return `<div class="panel metric" style="--accent:${colors[key]}">
      <div class="label"><span class="tile">${icon(key)}</span>${labels[key]}</div>
      <div class="value"><strong>${value}</strong>${graph(key, 114, 42, true)}</div>
      <small>${details[key]}</small>
    </div>`
  }).join('')
  draw()
  showAttention()
  table()
}

// The same SVG renderer draws the chart and the compact trends in the cards.
function graph(key, width, height, mini = false) {
  const values = series.map(d => d[key])
  const valid = values.filter(v => v != null)
  if (!valid.length) return mini ? '' : '<p>No measurements in this range</p>'
  const left = mini ? 1 : 52, right = width - (mini ? 1 : 24)
  const top = mini ? 3 : 12, bottom = height - (mini ? 2 : 32)
  const high = Math.max(...valid)
  const min = mini ? Math.min(...valid) : 0
  const unit = 10 ** Math.floor(Math.log10((high || 1) / 4))
  const step = Math.ceil(high / 4 / unit) * unit || 1
  const max = mini ? high : step * 4
  const x = i => values.length === 1 ? (left + right)/2 : left + i * (right-left) / (values.length-1)
  const y = v => max === min ? (top+bottom)/2 : bottom - (v-min)/(max-min)*(bottom-top)
  const color = colors[key]
  const id = mini ? key : 'chartFill'
  let svg = `<svg viewBox="0 0 ${width} ${height}" aria-hidden="true"><defs>
    <linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".21"/>
    <stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient></defs>`
  if (!mini) {
    for (let i = 0; i <= 4; i++) {
      const n = i * step
      const tick = key === 'rate' ? +n.toFixed(3)+'%' : (key==='cost'?'$':'') +
        n.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 })
      svg += `<path d="M${left} ${y(n)}H${right}" stroke="#e3e5ee" stroke-dasharray="4 4"/>
        <text x="${left-10}" y="${y(n)+4}" text-anchor="end">${tick}</text>`
    }
    const count = Math.min(values.length, Math.max(2, Math.floor((right-left)/74)+1))
    for (let i = 0; i < count; i++) {
      const index = Math.round(i*(values.length-1)/Math.max(count-1,1))
      svg += `<text x="${x(index)}" y="${height-4}" text-anchor="middle">${shortDate(dates[index])}</text>`
    }
  }
  let path = '', start
  values.forEach((v,i) => {
    if (v == null) return
    if (!path) start = i
    path += (path ? ' L' : 'M') + x(i) + ' ' + y(v)
    if (values[i+1] != null) return
    svg += `<path d="${path} V${bottom} H${x(start)} Z" fill="url(#${id})"/>
      <path d="${path}" fill="none" stroke="${color}" stroke-linejoin="round" stroke-linecap="round" stroke-width="${mini?2:2.8}"/>`
    if (!mini || i === start) svg += `<circle cx="${x(i)}" cy="${y(v)}" r="${mini?2:4}" stroke="white" stroke-width="1.5" fill="${color}"/>`
    path = ''
  })
  if (!mini) svg += `<line id="guide" y1="${top}" y2="${bottom}" stroke="#9396af" stroke-dasharray="4 3" visibility="hidden"/>`
  return svg + '</svg>'
}

function draw() {
  $('tooltip').hidden = true
  point = dates.length - 1
  document.querySelectorAll('[data-key]').forEach(el => el.setAttribute('aria-pressed', el.dataset.key === metric))
  $('chart').innerHTML = graph(metric, $('plot').clientWidth, $('plot').clientHeight)
}

function inspect(index) {
  if (!$('guide')) return
  point = Math.min(Math.max(0, index), series.length-1)
  const width = $('plot').clientWidth
  const x = series.length === 1 ? (width+28)/2 : 52 + point*(width-76)/(series.length-1)
  $('guide').setAttribute('x1', x)
  $('guide').setAttribute('x2', x)
  $('guide').setAttribute('visibility', 'visible')
  const tip = $('tooltip')
  const d = series[point]
  const dayRows = rows.filter(r => r.date === d.date)
  const expected = $('service').value ? 1 : data.services.length
  const partial = dayRows.length < expected || (metric === 'cost' && dayRows.some(r => r.cost_usd == null))
  tip.textContent = shortDate(d.date)+' · '+format(metric, d[metric]) + (partial && d[metric] != null ? ' · Partial' : '')
  tip.hidden = false
  tip.style.left = Math.max(0, Math.min(width-tip.offsetWidth, x-tip.offsetWidth/2))+'px'
}

function filter(service) {
  $('service').value = service
  $('query').value = ''
  metric = 'rate'
  render()
  window.scrollTo(0,0)
}

function showAttention() {
  const panel = $('attention')
  const alert = deterioration(rows, dates)
  if (!alert) {
    const message = dates.length < 2 || !rows.length ? 'Select at least two days with data to compare error rates.'
      : $('service').value && rows.length < Math.min(14, dates.length - dates.length % 2)
      ? 'Missing daily records prevent a complete error rate comparison.'
      : 'No increase of 0.5 percentage points or more across services with complete comparison windows.'
    panel.innerHTML = `<h2>${icon('info')}Error rate check</h2><p>${message}</p>`
  } else {
    const { service, before, after, change, prior, last } = alert
    const period = (window, value) => `<div class="comparison">
      <div class="bar"><span>${rangeLabel(window)}</span><b>${percent(value)}</b></div>
      <div class="track"><div style="width:${value/after*100}%"></div></div>
    </div>`
    panel.innerHTML = `<h2>${icon('rate')}Needs attention</h2>
      <p>The error rate for <strong>${service}</strong> rose by <strong>${change.toFixed(2)} percentage points</strong>.</p>
      ${period(prior, before)}${period(last, after)}`
    if ($('service').value) {
      const latest = rows.find(r => r.date === last.at(-1))
      panel.insertAdjacentHTML('beforeend', `<small>${shortDate(latest.date)} p95 · ${latest.p95_ms == null ? 'Unavailable' : number(latest.p95_ms)+' ms'}</small>`)
    } else {
      const view = document.createElement('button')
      view.textContent = 'Inspect ' + service
      view.className = 'inspect'
      view.onclick = () => filter(service)
      panel.append(view)
    }
  }
  if ($('service').value) {
    const reset = document.createElement('button')
    reset.className = 'inspect'
    reset.textContent = 'Show all services'
    reset.onclick = () => filter('')
    panel.append(reset)
  }
}

function table() {
  const query = $('query').value.toLowerCase().trim()
  const groups = data.services.filter(s => !$('service').value || $('service').value === s)
    .map(service => {
      const group = rows.filter(r => r.service === service)
      const latest = group.find(r => r.date === dates.at(-1))
      const region = data.rows.find(r => r.service === service).region
      return { service, region, latency: latest?.p95_ms, ...summarize(group) }
    }).filter(r => (r.service+' '+r.region).includes(query))
    .sort((a,b) => (b.rate ?? -1) - (a.rate ?? -1))
  $('count').textContent = groups.length
  $('services').innerHTML = groups.map(r => `<tr>
    <td><button class="service" data-service="${r.service}">${icon(r.service==='search'?'search':'server')}${r.service}</button></td>
    <td>${r.region}</td><td>${format('requests', r.requests)}</td>
    <td>${format('requests',r.errors)}</td><td><b>${format('rate', r.rate)}</b></td>
    <td>${r.latency == null ? '—' : number(r.latency)+' ms'}</td><td>${format('cost',r.cost)}</td>
  </tr>`).join('') || '<tr><td colspan="7">No matching services. Try another name or region.</td></tr>'
}

function exportCSV() {
  const fields = ['date','service','region','requests','errors','p95_ms','cost_usd']
  const lines = rows.map(row => fields.map(field => row[field]).join(','))
  const blob = new Blob([[fields.join(','), ...lines].join('\r\n')], { type:'text/csv' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${$('service').value || 'services'}-${dates[0]}-${dates.at(-1)}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

function setup() {
  dates = data.dates
  data.services.forEach(s => $('service').add(new Option(s,s)))
  $('source').textContent = `Full dataset · ${rangeLabel(data.dates)}, ${data.dates[0].slice(0,4)} · ${data.rows.length} service days included`
  for (const issue of data.issues) {
    const item = document.createElement('li')
    item.textContent = shortDate(issue.date) + ' · ' + issue.service + ' — ' + issue.note
    $('issues').append(item)
  }
  for (const el of [$('start'),$('end')]) {
    el.min = data.dates[0]
    el.max = data.dates.at(-1)
  }
  $('start').value = $('start').min
  $('end').value = $('end').max
  $('calendar').onclick = () => {
    $('start').value = dates[0]
    $('end').value = dates.at(-1)
    $('end').setCustomValidity('')
    $('dates').showModal()
  }
  document.querySelectorAll('[data-days]').forEach(btn => btn.onclick = () => {
    $('start').value = data.dates.slice(-Number(btn.dataset.days))[0]
    $('end').value = data.dates.at(-1)
    $('end').setCustomValidity('')
    $('date-form').requestSubmit()
  })
  $('date-form').oninput = () => $('end').setCustomValidity('')
  $('date-form').onsubmit = event => {
    event.preventDefault()
    if ($('end').value < $('start').value) {
      $('end').setCustomValidity('Choose a date on or after the start date.')
      return $('end').reportValidity()
    }
    dates = data.dates.filter(d => d >= $('start').value && d <= $('end').value)
    $('dates').close()
    render()
  }
  $('notes').onclick = () => $('details').showModal()
  document.querySelectorAll('.close').forEach(btn => btn.onclick = () => btn.closest('dialog').close())
  $('query').oninput = table
  $('service').onchange = event => filter(event.target.value)
  $('services').onclick = event => {
    const btn = event.target.closest('[data-service]')
    if (btn) filter(btn.dataset.service)
  }
  $('export').onclick = exportCSV
  document.querySelectorAll('[data-key]').forEach(btn => btn.onclick = () => {
    metric = btn.dataset.key
    draw()
  })
  const plot = $('plot')
  plot.onpointermove = e => {
    const offset = e.clientX - plot.getBoundingClientRect().left - 52
    inspect(Math.round(offset / (plot.clientWidth-76) * (series.length-1)))
  }
  plot.onfocus = () => inspect(point)
  plot.onblur = plot.onpointerleave = () => {
    $('tooltip').hidden = true
    $('guide')?.setAttribute('visibility','hidden')
  }
  plot.onkeydown = e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      inspect(point + (e.key === 'ArrowLeft' ? -1 : 1))
    }
  }
  for (const id of ['calendar','service','notes']) $(id).disabled = false
  $('status').hidden = true
  $('dashboard').hidden = false
  render()
  new ResizeObserver(draw).observe(plot)
}

try {
  const response = await fetch('./api/usage.json')
  if (!response.ok) throw new Error('API returned ' + response.status)
  data = await response.json()
  setup()
} catch (error) {
  console.error(error)
  $('dashboard').hidden = true
  $('status').hidden = false
  $('status').innerHTML = 'Could not load usage data. <button class="bordered">Retry</button>'
  $('status').querySelector('button').onclick = () => location.reload()
}
