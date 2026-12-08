import { useState, useEffect } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart, LineController, LineElement, PointElement,
  LinearScale, Title, CategoryScale, Tooltip, Legend, Filler
} from 'chart.js'
import { getPEHistory, type peHistory, type PERange } from '../data/pe-data'

Chart.register(LineController, LineElement, PointElement, LinearScale, Title, CategoryScale, Tooltip, Legend, Filler)

interface Props {
  ticker: string
}

const PEChart = ({ ticker }: Props) => {
  const [range, setRange] = useState<PERange>('1Y')
  const [peData, setPEData] = useState<peHistory[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    const fetchPE = async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await getPEHistory(ticker, range, controller.signal)
        setPEData(data)
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return
        setError('Could not load P/E history — is server.py running?')
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    fetchPE()
    return () => controller.abort()
  }, [range, ticker])

  const data = {
    labels: peData.map(p => p.date),
    datasets: [{
      label: `${ticker} P/E Ratio`,
      data: peData.map(p => p.pe),
      borderColor: '#2463e2',
      backgroundColor: 'rgba(36, 99, 226, 0.12)',
      fill: true,
      pointRadius: 0,
      tension: 0.3,
      borderWidth: 2,
      pointHoverRadius: 6,
      pointHoverBackgroundColor: '#2463e2',
      pointHoverBorderColor: '#fff',
      pointHoverBorderWidth: 2,
    }]
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'nearest' as const,
      intersect: false,
      axis: 'x' as const,
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        enabled: true,
        callbacks: {
          title: (items: any) => items[0].label,
          label: (item: any) => `P/E: ${Number(item.raw).toFixed(2)}x`
        }
      }
    },
    scales: {
      x: {
        ticks: {
          maxTicksLimit: 6,
          maxRotation: 0,
        },
        grid: { display: false }
      },
      y: {
        grid: { color: '#f0f0f0' },
        ticks: {
          callback: (value: number | string) => `${value}x`
        }
      }
    }
  }

  const ranges: PERange[] = ['6M', '1Y', '5Y']

  return (
    <div>
      {loading ? (
        <p className="metricLabel">Loading P/E chart...</p>
      ) : error ? (
        <p className="metricLabel" style={{ color: '#d60a22' }}>{error}</p>
      ) : peData.length === 0 ? (
        <p className="metricLabel">Not enough positive earnings data to calculate P/E history</p>
      ) : (
        <div className="peChartCanvas">
          <Line data={data} options={options} />
        </div>
      )}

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

export default PEChart