import time
import pandas as pd
import yfinance as yf

_pe_cache = {}
PE_CACHE_TTL = 3600

PE_RANGE_CONFIG = {
    "6M": {"period": "6mo", "interval": "1wk"},
    "1Y": {"period": "1y",  "interval": "1wk"},
    "5Y": {"period": "5y",  "interval": "1wk"},
}

def _strip_tz(index):
    dt = pd.to_datetime(index)
    return dt.tz_localize(None) if dt.tz is not None else dt

def get_pe_history(ticker: str, chart_range: str = "1Y") -> list[dict]:
    symbol = ticker.strip().upper()
    range_key = chart_range.upper()
    cfg = PE_RANGE_CONFIG.get(range_key, PE_RANGE_CONFIG["1Y"])

    cache_key = (symbol, range_key)
    cached = _pe_cache.get(cache_key)
    if cached and (time.time() - cached["ts"] < PE_CACHE_TTL):
        return cached["data"]

    stock = yf.Ticker(symbol)
    earnings_df = stock.get_earnings_dates(limit=40)
    if earnings_df is None or earnings_df.empty or "Reported EPS" not in earnings_df.columns:
        return []

    earnings_df = earnings_df[["Reported EPS"]].dropna().copy()
    earnings_df.index = _strip_tz(earnings_df.index).normalize()
    earnings_df = earnings_df[~earnings_df.index.duplicated(keep="first")].sort_index(ascending=False)
    earnings_list = [(dt, float(row["Reported EPS"])) for dt, row in earnings_df.iterrows()]

    hist = stock.history(period=cfg["period"], interval=cfg["interval"], auto_adjust=False)
    if hist is None or hist.empty:
        return []
    hist.index = _strip_tz(hist.index).normalize()

    result = []
    for price_dt, row in hist.iterrows():
        close = row.get("Close")
        if pd.isna(close):
            continue
        prior_four = [eps for (e_dt, eps) in earnings_list if e_dt <= price_dt][:4]
        if len(prior_four) < 4:
            continue
        ttm_eps = sum(prior_four)
        if ttm_eps <= 0:
            continue
        result.append({
            "date": price_dt.strftime("%Y-%m-%d"),
            "pe": round(float(close) / ttm_eps, 2),
        })

    _pe_cache[cache_key] = {"ts": time.time(), "data": result}
    return result