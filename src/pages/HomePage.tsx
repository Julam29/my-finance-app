import { useState } from 'react'
import { stockData, type dataFormat, type earningsReport } from '../data/stock-data'
import { formatMillions } from '../data/number-conversion'
import '../App.css'
import PriceChart from '../components/PriceChart'
import PEChart from '../components/PEChart'
import ValuationBar from '../components/ValuationBar'
import Header from '../components/Header'
import LoadingSpinner from '../components/LoadingSpinner'
import SectionNav, { type NavSection } from '../components/SectionNav'

export default function HomePage() {
  const [ticker, setTicker] = useState<string>('AAPL')
  const [result, setResult] = useState<dataFormat | null>(null)
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [description, setDescription] = useState<string | null>(null)

  const handleSearch = async () => {
    const cleanTicker = ticker.trim().toUpperCase()
    if (!cleanTicker) return

    setLoading(true)
    setError(null)
    setResult(null)
    setDescription(null)

    try {
      const data = await stockData(cleanTicker)
      setResult(data)

      try {
        const res = await fetch('http://localhost:3000/api/describe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ticker: cleanTicker,
            companyName: data.companyInfo.name,
          }),
        })
        if (res.ok) {
          const { description: aiDescription } = await res.json()
          setDescription(aiDescription ?? null)
        }
      } catch {
        console.log('AI description unavailable')
      }
    } catch {
      setError('Stock not found')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <Header
        ticker={ticker}
        setTicker={setTicker}
        onSearch={handleSearch}
      />

      {(loading || error) && (
        <div className="pageContainer">
          {loading && <LoadingSpinner message="Fetching stock data..." />}
          {error && <p>{error}</p>}
        </div>
      )}

      {result && (() => {
        const ttmEPS =
          result.basicData.epsTTM ||
          [...result.earnings]
            .sort((a: earningsReport, b: earningsReport) =>
              new Date(b.period).getTime() - new Date(a.period).getTime()
            )
            .slice(0, 4)
            .reduce((sum: number, e: earningsReport) => sum + (e.actual ?? 0), 0)

        const trailingPE = ttmEPS > 0 ? result.currentPrice / ttmEPS : null
        const forwardPE =
          result.forwardEPS.forwardEPS > 0
            ? result.currentPrice / result.forwardEPS.forwardEPS
            : null
        const twoYearForwardPE =
          result.forwardEPS.twoYearForwardEPS > 0
            ? result.currentPrice / result.forwardEPS.twoYearForwardEPS
            : null

        const sections: NavSection[] = [
          { id: 'overview', label: 'Overview & Chart' },
          { id: 'about', label: 'About' },
          { id: 'pe-history', label: 'Historical P/E' },
          { id: 'valuation', label: 'Valuation' },
          { id: 'profitability', label: 'Profitability' },
          { id: 'growth', label: 'Growth' },
          { id: 'health', label: 'Financial Health' },
          { id: 'dividends', label: 'Dividends' },
          { id: 'sector-valuation', label: 'vs. Sector' },
        ]

        return (
          <div className="pageWithSidebar">
            <SectionNav sections={sections} />

            <div className="mainContent">
              <div id="overview" className="companyHeader">
                <div className="companyTitleRow">
                  <span className="companyTitle">{result.companyInfo.name}</span>
                  <span className="currency">{result.companyInfo.currency}</span>
                </div>
                <div className="companySubRow">
                  <span className="exchangeTitle">{result.companyInfo.exchange}</span>
                  <span className="exchangeTitle">{result.companyInfo.industry}</span>
                </div>
              </div>

              <div className="sideBySide">
                <div className="priceChart">
                  {result.historicalPrices && (
                    <PriceChart
                      ticker={result.ticker}
                      historicalPrices={result.historicalPrices}
                    />
                  )}
                </div>

                <div className="keyData">
                  <h2 className="keyTitle">Key Data</h2>

                  <div className="keyDataItem">
                    <p className="metricLabel">Price</p>
                    <p className="metricValue">${result.currentPrice.toFixed(2)}</p>
                  </div>

                  <div className="keyDataItem">
                    <p className="metricLabel">Change</p>
                    <p
                      className="metricValue"
                      style={{
                        color: result.priceChange >= 0 ? '#037b66' : '#d60a22',
                      }}
                    >
                      {result.priceChange >= 0 ? '+' : ''}
                      {result.priceChange.toFixed(2)} (
                      {result.priceChange >= 0 ? '+' : ''}
                      {result.priceChangePercent.toFixed(2)}%)
                    </p>
                  </div>

                  <div className="keyDataItem">
                    <p className="metricLabel">P/E Ratio</p>
                    <p className="metricValue">
                      {trailingPE !== null ? trailingPE.toFixed(2) : 'N/A'}
                    </p>
                  </div>

                  <div className="keyDataItem">
                    <p className="metricLabel">Market Cap</p>
                    <p className="metricValue">
                      ${formatMillions(result.companyInfo.marketCap)}
                    </p>
                  </div>

                  <div className="keyDataItem">
                    <p className="metricLabel">52W High</p>
                    <p className="metricValue">${result.basicData.week52High}</p>
                  </div>

                  <div className="keyDataItem">
                    <p className="metricLabel">52W Low</p>
                    <p className="metricValue">${result.basicData.week52Low}</p>
                  </div>

                  <div className="keyDataItem">
                    <p className="metricLabel">Day's Range</p>
                    <p className="metricValue">
                      ${result.dayLow.toFixed(2)} – ${result.dayHigh.toFixed(2)}
                    </p>
                  </div>

                  <div className="keyDataItem">
                    <p className="metricLabel">Open</p>
                    <p className="metricValue">${result.open.toFixed(2)}</p>
                  </div>

                  <div className="keyDataItem">
                    <p className="metricLabel">Prev Close</p>
                    <p className="metricValue">${result.prevClose.toFixed(2)}</p>
                  </div>
                </div>
              </div>

              <div id="about" className="metricSection">
                <h3>About {result.companyInfo.name}</h3>
                <div className="aboutCompany">
                  {description ? (
                    <p className="companyDescription">{description}</p>
                  ) : (
                    <p className="metricLabel">
                      {loading ? 'Loading description...' : 'Description unavailable.'}
                    </p>
                  )}
                </div>
              </div>

              <div id="pe-history" className="metricSection">
                <h3>Historical P/E Ratio</h3>
                <div className="peChartBody">
                  <PEChart ticker={result.ticker} />
                </div>
              </div>

              <div className="metricsColumn">
                <div id="valuation" className="metricSection">
                  <h3>Valuation</h3>
                  <div className="metricsGrid">
                    <div className="metricItem">
                      <p className="metricLabel">Trailing P/E</p>
                      <p className="metricValue">
                        {trailingPE !== null ? trailingPE.toFixed(2) : 'N/A'}
                      </p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">Forward P/E</p>
                      <p className="metricValue">
                        {forwardPE !== null ? forwardPE.toFixed(2) : 'N/A'}
                      </p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">EV/EBITDA</p>
                      <p className="metricValue">{result.basicData.evEBITDA.toFixed(2)}</p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">P/B</p>
                      <p className="metricValue">{result.basicData.pbRatio.toFixed(2)}</p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">P/S</p>
                      <p className="metricValue">{result.basicData.psRatio.toFixed(2)}</p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">P/FCF</p>
                      <p className="metricValue">
                        {result.basicData.pfcfRatio > 0
                          ? result.basicData.pfcfRatio.toFixed(2)
                          : 'N/A'}
                      </p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">PEG</p>
                      <p className="metricValue">
                        {result.basicData.pegRatio > 0
                          ? result.basicData.pegRatio.toFixed(2)
                          : 'N/A'}
                      </p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">2Y Forward P/E</p>
                      <p className="metricValue">
                        {twoYearForwardPE !== null ? twoYearForwardPE.toFixed(2) : 'N/A'}
                      </p>
                    </div>
                  </div>
                </div>

                <div id="profitability" className="metricSection">
                  <h3>Profitability</h3>
                  <div className="metricsGrid">
                    <div className="metricItem">
                      <p className="metricLabel">Gross Margin</p>
                      <p className="metricValue">{result.basicData.grossMargin.toFixed(2)}%</p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">Operating Margin</p>
                      <p className="metricValue">{result.basicData.operatingMargin.toFixed(2)}%</p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">Net Margin</p>
                      <p className="metricValue">{result.basicData.netMargin.toFixed(2)}%</p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">ROE</p>
                      <p className="metricValue">{result.basicData.roe.toFixed(2)}%</p>
                    </div>
                  </div>
                </div>

                <div id="growth" className="metricSection">
                  <h3>Growth</h3>
                  <div className="metricsGrid">
                    <div className="metricItem">
                      <p className="metricLabel">Revenue YoY</p>
                      <p className="metricValue">{result.basicData.revGrowth_yoy.toFixed(2)}%</p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">5yr CAGR</p>
                      <p className="metricValue">{result.basicData.revGrowth_5yr.toFixed(2)}%</p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">EPS Growth YoY</p>
                      <p className="metricValue">{result.basicData.epsGrowthYoy.toFixed(2)}%</p>
                    </div>
                  </div>
                </div>

                <div id="health" className="metricSection">
                  <h3>Financial Health</h3>
                  <div className="metricsGrid">
                    <div className="metricItem">
                      <p className="metricLabel">Current Ratio</p>
                      <p className="metricValue">{result.basicData.currentRatio.toFixed(2)}</p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">Debt/Equity</p>
                      <p className="metricValue">{result.basicData.debtToEquity.toFixed(2)}</p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">ROA</p>
                      <p className="metricValue">{result.basicData.roa.toFixed(2)}%</p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">Beta</p>
                      <p className="metricValue">{result.basicData.beta.toFixed(2)}</p>
                    </div>
                  </div>
                </div>

                <div id="dividends" className="metricSection">
                  <h3>Dividends</h3>
                  <div className="metricsGrid">
                    <div className="metricItem">
                      <p className="metricLabel">Dividend Yield</p>
                      <p className="metricValue">
                        {result.basicData.dividendYield > 0
                          ? `${result.basicData.dividendYield.toFixed(2)}%`
                          : 'None'}
                      </p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">Annual Dividend</p>
                      <p className="metricValue">
                        {result.basicData.dividendPerShare > 0
                          ? `$${result.basicData.dividendPerShare.toFixed(2)}`
                          : '—'}
                      </p>
                    </div>
                    <div className="metricItem">
                      <p className="metricLabel">Payout Ratio</p>
                      <p className="metricValue">
                        {result.basicData.payoutRatio > 0
                          ? `${result.basicData.payoutRatio.toFixed(2)}%`
                          : '—'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div id="sector-valuation" className="metricSection">
                <h3>Valuation vs. Sector Averages</h3>
                <div className="valuationBarSection">
                  <div className="PEValuationBar">
                    <p className="valuationBarLabel">P/E Ratio</p>
                    {trailingPE !== null ? (
                      <ValuationBar
                        industry={result.companyInfo.industry}
                        measure="PE"
                        value={trailingPE}
                        flip={false}
                      />
                    ) : (
                      <p className="metricLabel">N/A (Negative or unavailable EPS)</p>
                    )}
                  </div>

                  <div className="GrowthValuationBar">
                    <p className="valuationBarLabel">Revenue Growth (YoY)</p>
                    <ValuationBar
                      industry={result.companyInfo.industry}
                      measure="Growth"
                      value={result.basicData.revGrowth_yoy}
                      flip={true}
                    />
                  </div>

                  <div className="GrowthValuationBar">
                    <p className="valuationBarLabel">Net Profit Margin</p>
                    <ValuationBar
                      industry={result.companyInfo.industry}
                      measure="Profit Margin"
                      value={result.basicData.netMargin}
                      flip={true}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}