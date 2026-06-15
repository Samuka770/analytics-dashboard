const channels = ['Organic', 'Social', 'Email', 'Paid']
const campaigns = [
  'Launch Page',
  'Creator Shorts',
  'Retargeting',
  'Newsletter',
  'Search Intent',
  'Partner Drop',
  'Studio Bundle',
  'Trial Upgrade',
]

const dayMs = 24 * 60 * 60 * 1000
const today = new Date('2026-06-15T12:00:00')

const rows = Array.from({ length: 90 }, (_, index) => {
  const date = new Date(today.getTime() - (89 - index) * dayMs)
  const channel = channels[index % channels.length]
  const campaign = campaigns[index % campaigns.length]
  const trend = index * 12
  const visits = 420 + ((index * 73) % 620) + (channel === 'Paid' ? 180 : 0)
  const conversion = 0.026 + ((index % 8) * 0.004) + (channel === 'Email' ? 0.018 : 0)
  const revenue = Math.round(visits * conversion * (78 + (index % 5) * 12) + trend)

  return {
    date,
    channel,
    campaign,
    visits,
    conversion,
    revenue,
  }
})

const elements = {
  range: document.querySelector('#range-filter'),
  channel: document.querySelector('#channel-filter'),
  kpis: document.querySelector('#kpi-grid'),
  chart: document.querySelector('#line-chart'),
  bars: document.querySelector('#bar-chart'),
  table: document.querySelector('#campaign-table'),
  rowCount: document.querySelector('#row-count'),
  rangeLabel: document.querySelector('#range-label'),
  channelLabel: document.querySelector('#channel-label'),
}

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const number = new Intl.NumberFormat('en-US')
const percent = new Intl.NumberFormat('en-US', {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

function getVisibleRows() {
  const range = Number(elements.range.value)
  const channel = elements.channel.value
  const start = new Date(today.getTime() - (range - 1) * dayMs)

  return rows.filter((row) => {
    const inRange = row.date >= start
    const inChannel = channel === 'all' || row.channel === channel
    return inRange && inChannel
  })
}

function sum(rowsToSum, key) {
  return rowsToSum.reduce((total, row) => total + row[key], 0)
}

function getTotals(visibleRows) {
  const revenue = sum(visibleRows, 'revenue')
  const visits = sum(visibleRows, 'visits')
  const conversions = visibleRows.reduce((total, row) => total + row.visits * row.conversion, 0)
  const conversion = visits ? conversions / visits : 0
  const averageOrder = conversions ? revenue / conversions : 0

  return { revenue, visits, conversion, averageOrder }
}

function renderKpis(visibleRows) {
  const totals = getTotals(visibleRows)
  const kpis = [
    ['Revenue', currency.format(totals.revenue), '+12.4%'],
    ['Visits', number.format(totals.visits), '+8.1%'],
    ['Conversion', percent.format(totals.conversion), '+2.8%'],
    ['Avg. order', currency.format(totals.averageOrder), '-1.6%', true],
  ]

  elements.kpis.replaceChildren()
  kpis.forEach(([label, value, delta, isDown]) => {
    const card = document.createElement('article')
    card.className = 'kpi-card'

    const labelElement = document.createElement('small')
    labelElement.textContent = label

    const valueElement = document.createElement('strong')
    valueElement.textContent = value

    const deltaElement = document.createElement('span')
    deltaElement.className = `delta ${isDown ? 'is-down' : ''}`.trim()
    deltaElement.textContent = delta

    card.append(labelElement, valueElement, deltaElement)
    elements.kpis.append(card)
  })
}

function groupByDay(visibleRows) {
  const grouped = new Map()

  visibleRows.forEach((row) => {
    const key = row.date.toISOString().slice(0, 10)
    grouped.set(key, (grouped.get(key) || 0) + row.revenue)
  })

  return Array.from(grouped, ([date, revenue]) => ({ date, revenue })).sort((a, b) =>
    a.date.localeCompare(b.date),
  )
}

function renderLineChart(visibleRows) {
  const data = groupByDay(visibleRows)
  const width = 720
  const height = 320
  const padding = 34
  const max = Math.max(...data.map((item) => item.revenue), 1)
  const min = Math.min(...data.map((item) => item.revenue), 0)
  const span = Math.max(max - min, 1)

  const points = data.map((item, index) => {
    const x = padding + (index / Math.max(data.length - 1, 1)) * (width - padding * 2)
    const y = height - padding - ((item.revenue - min) / span) * (height - padding * 2)
    return { x, y, ...item }
  })

  elements.chart.replaceChildren()

  for (let index = 0; index < 5; index += 1) {
    const y = padding + (index / 4) * (height - padding * 2)
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line')
    line.setAttribute('class', 'axis-line')
    line.setAttribute('x1', padding)
    line.setAttribute('x2', width - padding)
    line.setAttribute('y1', y)
    line.setAttribute('y2', y)
    elements.chart.append(line)
  }

  const path = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ')

  const area = `${path} L ${points.at(-1)?.x || padding} ${height - padding} L ${points[0]?.x || padding} ${
    height - padding
  } Z`

  const areaPath = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  areaPath.setAttribute('class', 'chart-area')
  areaPath.setAttribute('d', area)

  const linePath = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  linePath.setAttribute('class', 'chart-line')
  linePath.setAttribute('d', path)

  elements.chart.append(areaPath, linePath)

  points.slice(-8).forEach((point) => {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    circle.setAttribute('class', 'chart-point')
    circle.setAttribute('cx', point.x)
    circle.setAttribute('cy', point.y)
    circle.setAttribute('r', 5)
    elements.chart.append(circle)
  })
}

function renderBars(visibleRows) {
  const totals = channels.map((channel) => ({
    channel,
    revenue: sum(visibleRows.filter((row) => row.channel === channel), 'revenue'),
  }))
  const max = Math.max(...totals.map((item) => item.revenue), 1)

  elements.bars.replaceChildren()
  totals.forEach((item) => {
    const row = document.createElement('div')
    row.className = 'bar-row'

    const label = document.createElement('span')
    label.textContent = item.channel

    const track = document.createElement('div')
    track.className = 'bar-track'

    const fill = document.createElement('div')
    fill.className = 'bar-fill'
    fill.style.setProperty('--size', `${Math.max((item.revenue / max) * 100, 2)}%`)

    const value = document.createElement('strong')
    value.textContent = currency.format(item.revenue)

    track.append(fill)
    row.append(label, track, value)
    elements.bars.append(row)
  })
}

function renderTable(visibleRows) {
  elements.table.replaceChildren()
  elements.rowCount.textContent = `${visibleRows.length} rows`

  visibleRows
    .slice()
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 12)
    .forEach((row) => {
      const tableRow = document.createElement('tr')
      ;[row.campaign, row.channel, currency.format(row.revenue), number.format(row.visits), percent.format(row.conversion)].forEach(
        (value) => {
          const cell = document.createElement('td')
          cell.textContent = value
          tableRow.append(cell)
        },
      )
      elements.table.append(tableRow)
    })
}

function render() {
  const visibleRows = getVisibleRows()
  elements.rangeLabel.textContent = `${elements.range.value} days`
  elements.channelLabel.textContent = elements.channel.value === 'all' ? 'All' : elements.channel.value
  renderKpis(visibleRows)
  renderLineChart(visibleRows)
  renderBars(visibleRows)
  renderTable(visibleRows)
}

elements.range.addEventListener('change', render)
elements.channel.addEventListener('change', render)

render()
