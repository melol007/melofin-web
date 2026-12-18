// Contratos de /api/v1/market/{indicators,currencies,stocks}.

type Feed = {
  mode: 'live_feed' | 'demonstration'
  source: string | null
  failure: string | null
}

type Cached = { fetched_at: string | null }

export type CurrenciesResponse = Feed & {
  items: (Cached & {
    symbol: string
    name: string
    status: 'delayed' | 'stale' | 'unavailable' | 'demo'
    bid: string | null
    change_percent: string | null
    provider_time: string | null
  })[]
}

export type IndicatorsResponse = Feed & {
  items: (Cached & {
    id: string
    name: string
    unit: string
    status: 'published' | 'stale' | 'unavailable' | 'demo'
    value: string | null
    reference_date: string | null
  })[]
}

export type StocksResponse = Feed & {
  token_configured: boolean
  items: (Cached & {
    symbol: string
    status: 'delayed' | 'stale' | 'unavailable' | 'demo'
    price: string | null
    change_percent: string | null
    market_time: string | null
  })[]
}
