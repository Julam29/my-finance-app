export interface peHistory {
  date: string
  pe: number
}

export type PERange = '6M' | '1Y' | '5Y'

export const getPEHistory = async (
  ticker: string,
  range: PERange = '1Y',
  signal?: AbortSignal
): Promise<peHistory[]> => {
  const res = await fetch(
    `http://localhost:5000/api/pe-history/${encodeURIComponent(ticker)}?range=${range}`,
    { signal }
  )

  if (!res.ok) {
    throw new Error('Failed to fetch P/E history')
  }

  return res.json()
}