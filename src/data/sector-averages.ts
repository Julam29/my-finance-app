type Measure = 'PE' | 'Growth' | 'Profit Margin'
type ZoneRange = { low: number; high: number }

const DEFAULT_AVERAGES: Record<Measure, ZoneRange> = {
  PE: { low: 15, high: 28 },
  Growth: { low: 5, high: 15 },
  'Profit Margin': { low: 5, high: 15 },
}

const SECTOR_AVERAGES: Record<string, Record<Measure, ZoneRange>> = {
  Technology:            { PE: { low: 30, high: 50 }, Growth: { low: 10, high: 20 }, 'Profit Margin': { low: 10, high: 20 } },
  Software:              { PE: { low: 30, high: 50 }, Growth: { low: 10, high: 22 }, 'Profit Margin': { low: 10, high: 20 } },
  Semiconductors:        { PE: { low: 30, high: 70 }, Growth: { low: 5, high: 20 },  'Profit Margin': { low: 5, high: 15 } },
  Media:                 { PE: { low: 18, high: 30 }, Growth: { low: 5, high: 15 },  'Profit Margin': { low: 3, high: 10 } },
  'Diversified Consumer Services': { PE: { low: 18, high: 30 }, Growth: { low: 5, high: 15 }, 'Profit Margin': { low: 5, high: 15 } },
  'Metals & Mining':     { PE: { low: 10, high: 20 }, Growth: { low: 3, high: 12 },  'Profit Margin': { low: 5, high: 15 } },
  'Financial Services':  { PE: { low: 12, high: 20 }, Growth: { low: 5, high: 10 },  'Profit Margin': { low: 5, high: 15 } },
  Banking:               { PE: { low: 10, high: 16 }, Growth: { low: 3, high: 10 },  'Profit Margin': { low: 10, high: 25 } },
  Automobiles:           { PE: { low: 8, high: 20 },  Growth: { low: 3, high: 12 },  'Profit Margin': { low: 5, high: 15 } },
  Telecommunication:     { PE: { low: 12, high: 22 }, Growth: { low: 2, high: 8 },   'Profit Margin': { low: 5, high: 15 } },
  'Aerospace & Defense': { PE: { low: 18, high: 30 }, Growth: { low: 4, high: 12 },  'Profit Margin': { low: 5, high: 15 } },
  'Health Care':         { PE: { low: 20, high: 35 }, Growth: { low: 5, high: 15 },  'Profit Margin': { low: 5, high: 15 } },
  Biotechnology:         { PE: { low: 20, high: 40 }, Growth: { low: 8, high: 20 },  'Profit Margin': { low: 5, high: 15 } },
  Pharmaceuticals:       { PE: { low: 16, high: 28 }, Growth: { low: 4, high: 12 },  'Profit Margin': { low: 10, high: 22 } },
  Energy:                { PE: { low: 10, high: 18 }, Growth: { low: 3, high: 10 },  'Profit Margin': { low: 5, high: 15 } },
  Retail:                { PE: { low: 20, high: 35 }, Growth: { low: 5, high: 12 },  'Profit Margin': { low: 5, high: 15 } },
  Beverages:             { PE: { low: 20, high: 35 }, Growth: { low: 3, high: 10 },  'Profit Margin': { low: 5, high: 15 } },
}

export const sectorAverages = (measure: string, industry: string): ZoneRange => {
  const key = measure as Measure
  const sector = SECTOR_AVERAGES[industry]
  if (sector && sector[key]) return sector[key]
  return DEFAULT_AVERAGES[key] ?? { low: 0, high: 100 }
}