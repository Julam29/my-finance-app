import { useState, useEffect, useRef } from 'react'
import '../App.css'
import Header from '../components/Header'
import LoadingSpinner from '../components/LoadingSpinner'
import DeliverablesChart from '../components/DeliverablesChart'

interface SavedReportSummary {
  id: number
  ticker: string | null
  company: string
  period: string
  fiscal_year: number | null
  fiscal_quarter: number | null
  overall_grade: number
  filename: string | null
  created_at: string
}

interface ReportMetric {
  score: number
  note: string
}

interface ReportFinancials {
  currency: string | null
  revenue_millions: number | null
  revenue_growth_yoy_pct: number | null
  gross_margin_pct: number | null
  operating_margin_pct: number | null
  net_income_millions: number | null
  free_cash_flow_millions: number | null
  eps_diluted: number | null
}

interface ReportAnalysis {
  id?: number
  ticker?: string | null
  company: string
  period: string
  overall_grade: number
  analysis: string
  financials?: ReportFinancials | null
  metrics?: Record<string, ReportMetric>
  strengths?: string[]
  red_flags?: string[]
  error?: string
}

export default function ReportAnalyzer() {
  const [file, setFile] = useState<File | null>(null)
  const [ticker, setTicker] = useState('')
  const [result, setResult] = useState<ReportAnalysis | null>(null)
  const [history, setHistory] = useState<SavedReportSummary[]>([])
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [companyFilter, setCompanyFilter] = useState<string>('ALL')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const fetchHistory = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/reports')
      if (res.ok) setHistory(await res.json())
    } catch {
      // ignore if server is offline on initial render
    }
  }

  useEffect(() => {
    fetchHistory()
  }, [])

  const handleAnalyze = async () => {
    if (!file) return
    setLoading(true)
    setError(null)
    setResult(null)

    try {
      const form = new FormData()
      form.append('file', file)
      if (ticker.trim()) form.append('ticker', ticker.trim().toUpperCase())

      const res = await fetch('http://localhost:5000/api/analyze', {
        method: 'POST',
        body: form,
      })
      const data: ReportAnalysis = await res.json()
      setResult(data)
      if (res.ok && !data.error) {
        fetchHistory()
      }
    } catch {
      setError('Failed to connect to analyzer — is server.py running?')
    } finally {
      setLoading(false)
    }
  }

  const handleLoadReport = async (id: number) => {
    setError(null)
    try {
      const res = await fetch(`http://localhost:5000/api/reports/${id}`)
      if (res.ok) setResult(await res.json())
    } catch {
      setError('Failed to load saved report')
    }
  }

  const handleDeleteReport = async (id: number) => {
    try {
      const res = await fetch(`http://localhost:5000/api/reports/${id}`, { method: 'DELETE' })
      if (res.ok) {
        setHistory((prev) => prev.filter((r) => r.id !== id))
        setSelectedIds((prev) => prev.filter((x) => x !== id))
        if (result?.id === id) setResult(null)
      }
    } catch {
      setError('Failed to delete report')
    }
  }

  const toggleSelected = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const companies = Array.from(new Set(history.map((h) => h.company))).sort()
  const filteredHistory =
    companyFilter === 'ALL'
      ? history
      : history.filter((h) => h.company === companyFilter)

  return (
    <div>
      <Header />
      <div className="pageContainer">
        <div className="metricSection" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <input
            type="text"
            placeholder="Ticker symbol (optional, e.g. INTC)"
            value={ticker}
            onChange={(e) => setTicker(e.target.value)}
            style={{
              padding: '10px 12px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              maxWidth: '280px',
              fontSize: '0.9rem',
            }}
          />

          <div
            className="dropzone"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              const dropped = e.dataTransfer.files[0]
              if (dropped?.type === 'application/pdf') {
                setFile(dropped)
                setError(null)
              } else {
                setError('Please drop a PDF file.')
              }
            }}
            onClick={() => fileInputRef.current?.click()}
          >
            {file ? file.name : 'Drop a PDF here or click to browse'}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf"
              style={{ display: 'none' }}
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null)
                setError(null)
              }}
            />
          </div>

          <button
            className="primaryBtn"
            onClick={handleAnalyze}
            disabled={!file || loading}
          >
            {loading ? 'Analyzing...' : 'Analyze Report'}
          </button>
        </div>

        {error && <p style={{ color: '#ef4444' }}>{error}</p>}
        {loading && <LoadingSpinner message="Analyzing report..." />}

        {result && (
          <div className="reportResult">
            {result.error ? (
              <div className="metricSection">
                <p style={{ color: '#ef4444', padding: '16px' }}>{result.error}</p>
              </div>
            ) : (
              <>
                <div className="metricSection">
                  <h3>
                    {result.company} {result.ticker ? `(${result.ticker})` : ''} — {result.period}
                  </h3>
                  <div className="reportHeader">
                    <span className="reportGrade">{result.overall_grade}/10</span>
                  </div>
                </div>

                <div className="metricSection">
                  <h3>Analysis</h3>
                  <div className="aboutCompany">
                    <p>{result.analysis}</p>
                  </div>
                </div>

                {result.metrics && (
                  <div className="metricSection">
                    <h3>Metric Breakdown</h3>
                    <div className="metricsGrid">
                      {Object.entries(result.metrics).map(([key, val]) =>
                        val.score > 0 ? (
                          <div className="metricItem" key={key}>
                            <p className="metricLabel">{key.replace(/_/g, ' ')}</p>
                            <p className="metricValue">{val.score}/10</p>
                            <p className="metricNote">{val.note}</p>
                          </div>
                        ) : null
                      )}
                    </div>
                  </div>
                )}

                {result.strengths && result.strengths.length > 0 && (
                  <div className="metricSection">
                    <h3>Strengths</h3>
                    <div className="aboutCompany">
                      {result.strengths.map((s, i) => (
                        <p key={i}>✓ {s}</p>
                      ))}
                    </div>
                  </div>
                )}

                {result.red_flags && result.red_flags.length > 0 && (
                  <div className="metricSection">
                    <h3>Red Flags</h3>
                    <div className="aboutCompany">
                      {result.red_flags.map((f, i) => (
                        <p key={i}>✗ {f}</p>
                      ))}
                    </div>
                  </div>
                )}

                {selectedIds.length < 2 && (
                  <DeliverablesChart
                    ticker={result.ticker}
                    company={result.company}
                    refreshKey={result.id ?? history.length}
                  />
                )}
              </>
            )}
          </div>
        )}

        {selectedIds.length >= 2 && (
          <DeliverablesChart ids={selectedIds} refreshKey={history.length} />
        )}

        {history.length > 0 && (
          <div className="metricSection">
            <h3>Saved Analyses ({history.length}) — Check 2+ to Compare</h3>

            <div
              style={{
                padding: '12px 16px',
                display: 'flex',
                gap: '10px',
                flexWrap: 'wrap',
                alignItems: 'center',
                borderBottom: '1px solid #f1f5f9',
              }}
            >
              <select
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              >
                <option value="ALL">All Companies ({history.length})</option>
                {companies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className="range-btn"
                onClick={() => setSelectedIds(filteredHistory.map((h) => h.id))}
              >
                Select All Shown
              </button>

              {selectedIds.length > 0 && (
                <button
                  type="button"
                  className="range-btn"
                  onClick={() => setSelectedIds([])}
                >
                  Clear ({selectedIds.length})
                </button>
              )}
            </div>

            {filteredHistory.map((item) => (
              <div className="keyDataItem" key={item.id}>
                <input
                  type="checkbox"
                  checked={selectedIds.includes(item.id)}
                  onChange={() => toggleSelected(item.id)}
                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
                <div
                  onClick={() => handleLoadReport(item.id)}
                  style={{ cursor: 'pointer', flex: 1 }}
                >
                  <p className="metricValue">
                    {item.company} {item.ticker ? `(${item.ticker})` : ''} — {item.period}
                  </p>
                  <p className="metricLabel">
                    Grade: {item.overall_grade}/10 • {item.created_at}
                  </p>
                </div>
                <button className="dangerBtn" onClick={() => handleDeleteReport(item.id)}>
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}