import { useState, useEffect } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart, LineController, LineElement, PointElement,
  LinearScale, Title, CategoryScale, Tooltip, Legend,
  Filler
} from 'chart.js'
import { getHistoricalPrices } from '../data/stock-data'
import type { priceHistory } from '../data/stock-data'


Chart.register(LineController, LineElement, PointElement, LinearScale, Title, CategoryScale, Tooltip, Legend, Filler)

interface Props {
  ticker: string
  historicalPrices: priceHistory[]
}

type Range = '5D' | '1M' | '6M' | '1Y' | '5Y'

const rangeConfig: Record<Range, { interval: string; outputsize: number }> = {
  '5D':  { interval: '1h',     outputsize: 40  },  // hourly
  '1M':  { interval: '1day',   outputsize: 30  },
  '6M':  { interval: '1day',   outputsize: 180 },  // daily instead of weekly
  '1Y':  { interval: '1week',  outputsize: 52  },
  '5Y':  { interval: '1month', outputsize: 60  },
}

const PriceChart = ({ ticker, historicalPrices }: Props) => {
  const [range, setRange] = useState<Range>('1Y')
  const [prices, setPrices] = useState<priceHistory[]>([...historicalPrices].reverse())
  const [loading, setLoading] = useState<boolean>(false)

  useEffect(() => {
    const fetchPrices = async () => {
      setLoading(true)
      const { interval, outputsize } = rangeConfig[range]
      const data = await getHistoricalPrices(ticker, interval, outputsize)
      setPrices([...data].reverse())
      setLoading(false)
    }
    fetchPrices()
  }, [range, ticker])

  const isPositive = prices.length > 1 && prices[prices.length - 1].close >= prices[0].close

  const chartColor = isPositive ? '#22c55e' : '#ef4444'

  const data = {
    labels: prices.map(p => p.date),
    datasets: [{
      label: ticker,
      data: prices.map(p => p.close),
      borderColor: chartColor,
      backgroundColor: isPositive ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
      fill: true,
      pointRadius: 0,
      tension: 0.3,
      borderWidth: 2,
      pointHoverRadius: 6,     // appears on hover
      pointHoverBackgroundColor: chartColor,
      pointHoverBorderColor: '#fff',
      pointHoverBorderWidth: 2,
    }]
  }

  const options = {
    interaction: {
      mode: 'nearest' as const,
      intersect: false,
      axis: 'x'        // ← still snaps along x axis
    },
    plugins: {
      legend: { display: false },  // ← removes legend
      tooltip: {
        enabled: true,
        callbacks: {
          title: (items: any) => items[0].label,
          label: (item: any) => `$${item.raw.toFixed(2)}`
        }
      }
    },
    scales: {
      x: {
        ticks: {
          maxTicksLimit: 6,        // ← max 6 x-axis labels
          maxRotation: 0,          // ← no rotation
        },
        grid: { display: false }   // ← removes vertical grid lines
      },
      y: {
        grid: { color: '#f0f0f0' }
      }
    }
  }

  const crosshairPlugin = {
  id: 'crosshair',
  afterDraw(chart: any) {
    try {
      if (!chart.tooltip || !chart.tooltip._active || !chart.tooltip._active.length) return
      const ctx = chart.ctx
      const activePoint = chart.tooltip._active[0]
      const x = activePoint.element.x
      const y = activePoint.element.y
      const leftX = chart.scales.x.left
      const rightX = chart.scales.x.right
      const topY = chart.scales.y.top
      const bottomY = chart.scales.y.bottom

      ctx.save()
      ctx.lineWidth = 1
      ctx.strokeStyle = '#aaaaaa'
      ctx.setLineDash([4, 4])

      // vertical line
      ctx.beginPath()
      ctx.moveTo(x, topY)
      ctx.lineTo(x, bottomY)
      ctx.stroke()

      // horizontal line
      ctx.beginPath()
      ctx.moveTo(leftX, y)
      ctx.lineTo(rightX, y)
      ctx.stroke()

      ctx.restore()
    } catch {
      // fail silently
    }
  }
  }

  const ranges: Range[] = ['5D', '1M', '6M', '1Y', '5Y']

  return (
    <div>
      {loading ? <p>Loading chart...</p> : <Line data={data} options={options} plugins={[crosshairPlugin]} />}
      <div className="chart-styles">
        {ranges.map(r => (
          <button
            key={r}
            onClick={() => setRange(r)}
            className={`range-btn ${range === r ? 'active' : ''}`}
          >
            {r}
          </button>
        ))}
      </div>

    </div>
  )
}

export default PriceChart