import { Link } from 'react-router-dom'

export default function Header({ ticker, setTicker, onSearch }: {
  ticker?: string
  setTicker?: (val: string) => void
  onSearch?: () => void
}) {
  return (
    <header>
      <div className="headerLeft">
        <Link to="/" className="headerLogo">Personal Finance</Link>
      </div>

      <div className="headerCenter">
        {setTicker && onSearch && (
          <div className="search">
            <input
              type="text"
              placeholder="Search for a stock..."
              value={ticker}
              onChange={(e) => setTicker(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') onSearch() }}
            />
            <button onClick={onSearch}>Search</button>
          </div>
        )}
      </div>

      <div className="headerRight">
        <Link to="/" className="headerNav">Home</Link>
        <Link to="/analyze" className="headerNav">Analyzer</Link>
      </div>
    </header>
  )
}