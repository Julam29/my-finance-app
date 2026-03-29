import { useState } from 'react'
import { stockData, type EarningsReport } from './data/stock-data'
import './App.css'

function App() {
  // try changing this number
  // const price: number = 182.50

  // useState lets you track values that change
  // const [count, setCount] = useState<number>(0)
  const [ticker, setTicker] = useState<string>('AAPL')
  const [result, setResult] = useState<any | null>(null)
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  const handleSearch = async () => {
  if (!ticker) return

  setLoading(true)
  setError(null)

  try {
    const data = await stockData(ticker.toUpperCase())
    setResult(data)
    } catch (err) {
      setError('Stock not found')
    } finally {
      setLoading(false)
    }
  }



return (
  <div>
    <header>
      <div className="search">
        <input
          type="text"
          placeholder="Search for a stock..."
          value={ticker}
          onChange={(e) => setTicker(e.target.value)}
        />
        <button onClick={handleSearch}>Search</button>
      </div>
    </header>

    {loading && <p>Loading...</p>}
    {error && <p>{error}</p>}

    {result && (() => {
      const totalActualEPS = result.earnings.reduce((sum: number, e: EarningsReport) => sum + (e.actual ?? 0), 0)
      const PE_ratio = totalActualEPS !== 0 ? result.currentPrice / totalActualEPS : 0

      return (
        <div>
          <h2>{result.ticker}</h2>
          <p>Price: ${result.currentPrice}</p>
          <p>Change: {result.priceChange} ({result.priceChangePercent}%)</p>
          <p>Total EPS: {totalActualEPS}</p>
          <p>P/E Ratio: {PE_ratio.toFixed(2)}</p>

          {result.earnings.map((report: any) => (
            <div key={report.period}>
              <p>Q{report.quarter} {report.period}</p>
              <p>Actual EPS: {report.actual}</p>
              <p>Estimate: {report.estimate}</p>
              <p>Surprise: {report.surprise}</p>
            </div>
          ))}
        </div>
      )
    })()}

  </div>
)
}

export default App