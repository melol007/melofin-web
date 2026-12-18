// Contratos de /api/v1/market/indicators.

type Feed = {
  mode: 'live_feed' | 'demonstration'
  source: string | null
  failure: string | null
}

type Cached = { fetched_at: string | null }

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
