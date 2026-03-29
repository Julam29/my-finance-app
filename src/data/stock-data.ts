import { DefaultApi, Configuration } from "finnhub-ts";

const api = new DefaultApi(
  new Configuration({
    apiKey: import.meta.env.VITE_FINNHUB_API_KEY,
  })
);

export interface EarningsReport {
  actual: number      // actual EPS
  estimate: number    // analyst estimate EPS
  period: string      // e.g. "2024-09-30"
  quarter: number     // e.g. 3 for Q3
  surprise: number    // difference
}

export interface dataFormat {
    ticker: string;
    currentPrice : number;
    priceChange: number;
    priceChangePercent: number;
    earnings: EarningsReport[];
}

export async function stockData(ticker: string): Promise<dataFormat> {
  const { data: quoteData } = await api.quote(ticker);

  const { data: earningsData } = await api.companyEarnings(ticker, 4);
  // console.log(earningsData);

  return {
    ticker,
    currentPrice: quoteData.c ?? 0,
    priceChange: quoteData.d ?? 0,
    priceChangePercent: quoteData.dp ?? 0,
    earnings: earningsData?.map((e: any) => ({
      actual: e.actual ?? 0,
      estimate: e.estimate ?? 0,
      period: e.period ?? '',
      quarter: e.quarter ?? 0,
      surprise: e.surprise ?? 0
    })) ?? []

  }
};

