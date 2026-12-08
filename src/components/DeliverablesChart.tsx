import { useState, useEffect } from 'react'
import { Bar, Line } from 'react-chartjs-2'
import {
  Chart,
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Title,
  Tooltip,
  Legend,
} from 'chart.js'

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Title,
  Tooltip,
  Legend
)

interface TrendRow {
  id: number
  ticker: string | null
  company: string
  period: string
  fiscal_year: number | null
  fiscal_quarter: number | null
  overall_grade: number
  currency: string | null
  revenue_millions: number | null
  revenue_growth_yoy_pct: number | null
  gross_margin_pct: number | null
  operating_margin_pct: number | null
  net_income_millions: number | null
  free_cash_flow_millions: number | null
  eps_diluted: number | null
}

type MetricView = 'revenue' | 'net_income' | 'fcf' | 'margins' | 'eps' | 'grade'

interface Props {
  ids?: number[]
  ticker?: string | null
  company?: string | null
  refreshKey?: number | string
}

const fmtMoney = (val: number | null | undefined) => {
  if (val === null || val === undefined) return '—'
  const abs = Math.abs(val).toLocaleString()
  return val < 0 ? `-$${abs}M` : `$${abs}M`
}

const fmtPct = (val: number | null | undefined) =>
  val === null || val === undefined ? '—' : `${val.toFixed(1)}%`

const fmtEps = (val: number | null | undefined) => {
  if (val === null || val === undefined) return '—'
  return val < 0 ? `-$${Math.abs(val).toFixed(2)}` : `$${val.toFixed(2)}`
}

export default function DeliverablesChart({ ids, ticker, company, refreshKey }: Props) {
  const [rows, setRows] = useState<TrendRow[]>([])
  const [view, setView] = useState<MetricView>('revenue')
  const [loading, setLoading] = useState(false)

  const idsKey = ids?.join(',') ?? ''

  useEffect(() => {
    const controller = new AbortController()

    const fetchTrends = async () => {
      if (idsKey) {
        setLoading(true)
        try {
          const res = await fetch(
            `http://localhost:5000/api/reports/compare?ids=${idsKey}`,
            { signal: controller.signal }
          )
          if (res.ok) setRows(await res.json())
        } catch (err: unknown) {
          if (err instanceof Error && err.name === 'AbortError') return
        } finally {
          if (!controller.signal.aborted) setLoading(false)
        }
        return
      }

      if (!ticker && !company) {
        setRows([])
        return
      }

      const params = new URLSearchParams()
      if (ticker) params.set('ticker', ticker)
      if (company) params.set('company', company)

      setLoading(true)
      try {
        const res = await fetch(
          `http://localhost:5000/api/reports/trends?${params.toString()}`,
          { signal: controller.signal }
        )
        if (res.ok) setRows(await res.json())
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    fetchTrends()
    return () => controller.abort()
  }, [idsKey, ticker, company, refreshKey])

  if (loading) {
    return <p className="metricLabel" style={{ padding: '16px' }}>Loading comparison...</p>
  }
  if (rows.length === 0) return null

  const uniqueCompanies = new Set(rows.map((r) => r.company))
  const isMultiCompany = uniqueCompanies.size > 1

  const labels = rows.map((r) =>
    isMultiCompany ? `${r.company} (${r.period})` : r.period
  )

  const isBar = view === 'revenue' || view === 'net_income' || view === 'fcf'

  const getChartData = () => {
    if (view === 'margins') {
      return {
        labels,
        datasets: [
          {
            label: 'Gross Margin (%)',
            data: rows.map((r) => r.gross_margin_pct),
            borderColor: '#2463e2',
            backgroundColor: '#2463e2',
            tension: 0.25,
          },
          {
            label: 'Operating Margin (%)',
            data: rows.map((r) => r.operating_margin_pct),
            borderColor: '#037b66',
            backgroundColor: '#037b66',
            tension: 0.25,
          },
        ],
      }
    }

    const config: Record<
      Exclude<MetricView, 'margins'>,
      { label: string; values: (number | null)[]; color: string }
    > = {
      revenue:    { label: 'Revenue ($M)',         values: rows.map((r) => r.revenue_millions),        color: '#2463e2' },
      net_income: { label: 'Net Income ($M)',      values: rows.map((r) => r.net_income_millions),     color: '#0ea5e9' },
      fcf:        { label: 'Free Cash Flow ($M)',  values: rows.map((r) => r.free_cash_flow_millions), color: '#10b981' },
      eps:        { label: 'Diluted EPS ($)',      values: rows.map((r) => r.eps_diluted),             color: '#8b5cf6' },
      grade:      { label: 'AI Grade (/10)',       values: rows.map((r) => r.overall_grade),           color: '#f59e0b' },
    }

    const active = config[view]
    return {
      labels,
      datasets: [
        {
          label: active.label,
          data: active.values,
          backgroundColor: isBar ? 'rgba(36, 99, 226, 0.8)' : active.color,
          borderColor: active.color,
          borderRadius: isBar ? 6 : 0,
          tension: 0.25,
        },
      ],
    }
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: view === 'margins' },
    },
    scales: {
      x: { grid: { display: false } },
      y: { grid: { color: '#f1f5f9' } },
    },
  }

  const tabs: { key: MetricView; label: string }[] = [
    { key: 'revenue', label: 'Revenue' },
    { key: 'net_income', label: 'Net Income' },
    { key: 'fcf', label: 'Free Cash Flow' },
    { key: 'margins', label: 'Margins' },
    { key: 'eps', label: 'EPS' },
    { key: 'grade', label: 'AI Grade' },
  ]

  return (
    <div className="metricSection">
      <h3>
        {isMultiCompany
          ? `Cross-Company Comparison (${rows.length} Reports)`
          : `Quarterly Deliverables Comparison (${rows[0].company})`}
      </h3>
      <div className="peChartBody">
        <div className="chart-styles" style={{ marginTop: 0 }}>
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setView(t.key)}
              className={`range-btn ${view === t.key ? 'active' : ''}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {rows.length < 2 ? (
          <p className="metricLabel" style={{ margin: '12px 0' }}>
            Analyze or select at least 2 reports to visualize trend comparisons.
          </p>
        ) : (
          <div className="peChartCanvas">
            {isBar ? <Bar data={getChartData()} options={options} /> : <Line data={getChartData()} options={options} />}
          </div>
        )}

        <div className="trendsTableWrap">
          <table className="trendsTable">
            <thead>
              <tr>
                <th>{isMultiCompany ? 'Company / Period' : 'Period'}</th>
                <th>AI Grade</th>
                <th>Revenue</th>
                <th>Rev YoY</th>
                <th>Gross Margin</th>
                <th>Op Margin</th>
                <th>Net Income</th>
                <th>FCF</th>
                <th>EPS</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong>{isMultiCompany ? `${r.company} — ${r.period}` : r.period}</strong>
                  </td>
                  <td>{r.overall_grade}/10</td>
                  <td>{fmtMoney(r.revenue_millions)}</td>
                  <td>{fmtPct(r.revenue_growth_yoy_pct)}</td>
                  <td>{fmtPct(r.gross_margin_pct)}</td>
                  <td>{fmtPct(r.operating_margin_pct)}</td>
                  <td>{fmtMoney(r.net_income_millions)}</td>
                  <td>{fmtMoney(r.free_cash_flow_millions)}</td>
                  <td>{fmtEps(r.eps_diluted)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}