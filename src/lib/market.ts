// Fonte única dos dados de mercado: a faixa da Home e a área /mercado leem daqui.
// Nada é calculado nem completado no navegador; o que a API não traz aparece vazio.
import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from './apiClient.ts'
import { decimal, money } from './format.ts'
import type { IndicatorsResponse, StocksResponse } from '../types/market.ts'

export type GroupKey = 'indicators' | 'currencies' | 'stocks'

export type MarketRow = {
  id: string
  name: string
  /** Nome curto para a faixa. */
  short: string
  value: string | null
  unit: string
  change: number | null
  /** Data ou hora informada pela fonte. */
  reference: string | null
  fetchedAt: string | null
  status: 'delayed' | 'published' | 'stale' | 'unavailable' | 'demo'
}

export type MarketGroup = {
  key: GroupKey
  title: string
  note: string
  source: string
  demo: boolean
  failure: string | null
  rows: MarketRow[]
}

export const STATUS = {
  delayed: 'Atrasado',
  published: 'Publicado',
  stale: 'Desatualizado',
  unavailable: 'Indisponível',
  demo: 'Demonstração',
}

const FAILURES: Record<string, string> = {
  rate_limited: 'A fonte recusou a consulta por limite de requisições.',
  source_unavailable: 'A fonte não respondeu a parte das consultas.',
  invalid_response: 'A fonte devolveu uma resposta inválida.',
}

const dateTime = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
})
export const moment = (iso: string | null) =>
  iso === null ? null : `${dateTime.format(new Date(iso))} (Brasília)`
// Data sem hora: formatada pelo texto, para o fuso não mudar o dia.
const day = (iso: string | null) => (iso === null ? null : iso.split('-').reverse().join('/'))

const percent = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
})
export const changeText = (value: number | null) => (value === null ? '—' : `${percent.format(value)}%`)

const INDICATOR_SHORT: Record<string, string> = {
  selic_target: 'SELIC',
  cdi: 'CDI',
  ipca_month: 'IPCA MÊS',
  ipca_12m: 'IPCA 12M',
  tr: 'TR',
}

const source = (data: { source: string | null }) => data.source ?? 'Dados fictícios (demonstração)'
const base = (data: { source: string | null; mode: string; failure: string | null }) => ({
  source: source(data),
  demo: data.mode === 'demonstration',
  failure: data.failure === null ? null : (FAILURES[data.failure] ?? 'A fonte falhou.'),
})

function indicators(data: IndicatorsResponse): MarketGroup {
  return {
    ...base(data),
    key: 'indicators',
    title: 'Indicadores',
    note: 'Séries do Banco Central. A referência é a data da série; a variação não é informada.',
    rows: data.items.map((item) => ({
      id: item.id,
      name: item.name,
      short: INDICATOR_SHORT[item.id] ?? item.name,
      value: item.value === null ? null : `${decimal(item.value)}%`,
      unit: item.unit,
      change: null,
      reference: day(item.reference_date),
      fetchedAt: item.fetched_at,
      status: item.status,
    })),
  }
}

function stocks(data: StocksResponse): MarketGroup {
  return {
    ...base(data),
    key: 'stocks',
    title: 'Ações',
    note:
      data.mode === 'live_feed' && !data.token_configured
        ? 'Sem token na fonte, só quatro ações de teste têm cotação.'
        : 'Cotação em reais. A referência é o horário de mercado informado pela fonte.',
    rows: data.items.map((item) => ({
      id: item.symbol,
      name: item.symbol,
      short: item.symbol,
      value: item.price === null ? null : money(item.price),
      unit: 'R$ por ação',
      change: item.change_percent === null ? null : Number(item.change_percent),
      reference: moment(item.market_time),
      fetchedAt: item.fetched_at,
      status: item.status,
    })),
  }
}

// Câmbio e cripto vêm direto da AwesomeAPI (pública, sem chave), pelo navegador.
const RATES_URL =
  'https://economia.awesomeapi.com.br/last/USD-BRL,EUR-BRL,GBP-BRL,CAD-BRL,BTC-BRL,ETH-BRL'
const RATES_KEY = 'melofin:cambio:3'
const RATES = [
  { id: 'USDBRL', name: 'Dólar americano', short: 'DÓLAR' },
  { id: 'EURBRL', name: 'Euro', short: 'EURO' },
  { id: 'GBPBRL', name: 'Libra esterlina', short: 'LIBRA' },
  { id: 'CADBRL', name: 'Dólar canadense', short: 'DÓLAR CANADENSE' },
  { id: 'BTCBRL', name: 'Bitcoin', short: 'BITCOIN' },
  { id: 'ETHBRL', name: 'Ethereum', short: 'ETHEREUM' },
]

type Saved = { savedAt: number; rows: MarketRow[] }

// sessionStorage pode lançar erro em alguns modos de privacidade.
function readRates(): Saved | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(RATES_KEY) ?? 'null') as Saved | null
    return Array.isArray(saved?.rows) ? saved : null
  } catch {
    return null
  }
}

async function fetchRates(): Promise<Saved> {
  const response = await fetch(RATES_URL, {
    signal: AbortSignal.timeout(10_000),
    referrerPolicy: 'no-referrer',
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const data = (await response.json()) as Record<string, Record<string, string> | undefined>
  const savedAt = Date.now()
  const rows = RATES.map(({ id, name, short }): MarketRow => {
    const price = Number(data[id]?.bid)
    const change = Number(data[id]?.pctChange)
    const time = Number(data[id]?.timestamp) * 1000
    const valid = price > 0 && time > 0
    return {
      id,
      name,
      short,
      value: valid ? money(data[id]!.bid) : null,
      unit: 'R$ por unidade',
      change: valid && Number.isFinite(change) ? change : null,
      reference: valid ? moment(new Date(time).toISOString()) : null,
      fetchedAt: new Date(savedAt).toISOString(),
      status: valid ? 'delayed' : 'unavailable',
    }
  })
  if (rows.every((row) => row.value === null)) throw new Error('Resposta inesperada')
  const saved = { savedAt, rows }
  try {
    sessionStorage.setItem(RATES_KEY, JSON.stringify(saved))
  } catch {
    // sem cache: a próxima visita busca de novo
  }
  return saved
}

async function currencies(force: boolean): Promise<MarketGroup> {
  const group = (rows: MarketRow[], failure: string | null): MarketGroup => ({
    key: 'currencies',
    title: 'Moedas e criptomoedas',
    note: 'Valor de compra em reais e variação do dia. A referência é a hora informada pela fonte.',
    source: 'AwesomeAPI',
    demo: false,
    failure,
    rows,
  })
  const saved = readRates()
  if (!force && saved && Date.now() - saved.savedAt < TTL_MS) return group(saved.rows, null)
  try {
    return group((await fetchRates()).rows, null)
  } catch {
    if (!saved) throw new Error('A AwesomeAPI não respondeu.')
    // Mostra o último valor desta sessão, identificado como antigo.
    return group(
      saved.rows.map((row) => ({ ...row, status: row.value ? 'stale' : row.status })),
      'A AwesomeAPI não respondeu. Valores da última consulta.',
    )
  }
}

const LOADERS: Record<GroupKey, (force: boolean) => Promise<MarketGroup>> = {
  indicators: () => api.indicators().then(indicators),
  currencies,
  stocks: () => api.stocks().then(stocks),
}

// Cache da aba: ao ir da Home para /mercado, os números são exatamente os mesmos.
const TTL_MS = 5 * 60_000
const cache = new Map<GroupKey, { at: number; request: Promise<MarketGroup> }>()

function load(key: GroupKey, force: boolean) {
  const saved = cache.get(key)
  if (!force && saved && Date.now() - saved.at < TTL_MS) return saved.request
  const request = LOADERS[key](force)
  cache.set(key, { at: Date.now(), request })
  // Falha não fica no cache.
  request.catch(() => cache.get(key)?.request === request && cache.delete(key))
  return request
}

export type GroupState = {
  data: MarketGroup | null
  error: string | null
  loading: boolean
  reload: () => void
}

export function useMarket(key: GroupKey): GroupState {
  const [state, setState] = useState<Omit<GroupState, 'reload'>>({
    data: null,
    error: null,
    loading: true,
  })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    load(key, attempt > 0).then(
      (data) => active && setState({ data, error: null, loading: false }),
      (failure) => {
        if (!active) return
        const error = failure instanceof ApiError ? failure.message : 'Não foi possível carregar.'
        // O que já estava na tela continua, identificado pelo erro ao lado.
        setState((current) => ({ data: current.data, error, loading: false }))
      },
    )
    return () => {
      active = false
    }
  }, [key, attempt])

  const reload = useCallback(() => {
    setState((current) => ({ ...current, error: null, loading: true }))
    setAttempt((n) => n + 1)
  }, [])

  return { ...state, reload }
}
