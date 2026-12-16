import { useCallback, useEffect, useState } from 'react'
import styles from './MarketTicker.module.css'

// Tipos conforme QuotesResponse no OpenAPI da melofin-api.
type Quote = {
  symbol: string
  status: 'delayed' | 'stale' | 'unavailable' | 'demo'
  price: string | null
  change_percent: string | null
  market_time: string | null
}

type Quotes = {
  mode: 'live_feed' | 'demonstration'
  source: string | null
  quotes: Quote[]
  notice: string
}

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; data: Quotes }

const URL_QUOTES = `${import.meta.env.VITE_API_BASE_URL ?? ''}/api/v1/market/quotes`
const TIMEOUT_MS = 75_000 // cobre o cold start do Render
const SLOW_MS = 4_000

const STATUS_LABEL: Record<Quote['status'], string> = {
  demo: 'demonstração',
  delayed: 'atraso ~30 min',
  stale: 'desatualizada',
  unavailable: 'indisponível',
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const percent = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
})
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

// Referências fictícias: a API não fornece estes itens. São sempre marcadas como "demo".
const REFERENCES = [
  { symbol: 'DÓLAR', value: 'R$ 5,00', change: 0.5 },
  { symbol: 'BITCOIN', value: 'R$ 100.000,00', change: -1 },
  { symbol: 'IFIX', value: '1.000,00 pts', change: 0.25 },
  { symbol: 'SELIC', value: '10,00% a.a.', change: 0 },
]

const ICONS = {
  pause: 'M5 3v10M11 3v10',
  play: 'M5 3l8 5-8 5z',
  reload: 'M13 8a5 5 0 1 1-1.5-3.6M13 2v3h-3',
}

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path
        d={ICONS[name]}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Change({ value }: { value: number }) {
  const tone = value > 0 ? styles.up : value < 0 ? styles.down : undefined
  return <span className={tone}>{percent.format(value)}%</span>
}

function Items({ quotes, copy }: { quotes: Quote[]; copy?: boolean }) {
  return (
    <ul className={copy ? styles.copy : undefined} aria-hidden={copy || undefined}>
      {quotes.map((quote) => (
        <li
          key={quote.symbol}
          title={
            quote.market_time
              ? `Referência: ${dateTime.format(new Date(quote.market_time))}`
              : undefined
          }
        >
          <strong>{quote.symbol}</strong>
          {quote.price === null || quote.status === 'unavailable' ? (
            <span>cotação indisponível</span>
          ) : (
            <>
              <span>{brl.format(Number(quote.price))}</span>
              {quote.change_percent !== null && <Change value={Number(quote.change_percent)} />}
              {quote.status !== 'demo' && <small>{STATUS_LABEL[quote.status]}</small>}
            </>
          )}
        </li>
      ))}
      {REFERENCES.map((item) => (
        <li key={item.symbol}>
          <strong>{item.symbol}</strong>
          <span>{item.value}</span>
          <Change value={item.change} />
          <small>demo</small>
        </li>
      ))}
    </ul>
  )
}

// Uma busca por carregamento do site: voltar à home não consulta a API de novo.
let cache: Quotes | null = null

async function fetchQuotes(signal: AbortSignal): Promise<Quotes> {
  const response = await fetch(URL_QUOTES, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const data = (await response.json()) as Quotes
  if (!Array.isArray(data.quotes)) throw new Error('Resposta inesperada')
  return data
}

export function MarketTicker() {
  const [state, setState] = useState<State>(
    cache ? { kind: 'ready', data: cache } : { kind: 'loading' },
  )
  const [slow, setSlow] = useState(false)
  const [request, setRequest] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (cache && request === 0) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS)

    fetchQuotes(controller.signal)
      .then((data) => {
        cache = data
        setState({ kind: 'ready', data })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ kind: 'error' })
      })
      .finally(() => {
        window.clearTimeout(timer)
        if (!controller.signal.aborted) setSlow(false)
      })

    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [request])

  const refresh = useCallback(() => {
    setState({ kind: 'loading' })
    setRequest((n) => n + 1)
  }, [])

  const data = state.kind === 'ready' ? state.data : null
  const quotes = data?.quotes ?? []
  let message = ''
  if (state.kind === 'loading') {
    message = slow
      ? 'A API está acordando. O primeiro acesso pode levar cerca de um minuto.'
      : 'Carregando cotações…'
  } else if (quotes.length === 0) {
    message = 'Cotação indisponível.'
  }

  return (
    <section className={styles.ticker} aria-label="Cotações">
      <div className={styles.strip}>
        <div className={styles.viewport}>
          <div className={paused ? `${styles.track} ${styles.paused}` : styles.track}>
            <Items quotes={quotes} />
            <Items quotes={quotes} copy />
          </div>
        </div>
        <div className={styles.controls}>
          <span className={styles.badge}>Demo / Atrasado</span>
          <button
            type="button"
            className={styles.pause}
            aria-label={paused ? 'Retomar a faixa' : 'Pausar a faixa'}
            title={paused ? 'Retomar a faixa' : 'Pausar a faixa'}
            onClick={() => setPaused((on) => !on)}
          >
            <Icon name={paused ? 'play' : 'pause'} />
          </button>
          <button
            type="button"
            aria-label="Atualizar cotações"
            title="Atualizar cotações"
            disabled={state.kind === 'loading'}
            onClick={refresh}
          >
            <Icon name="reload" />
          </button>
        </div>
      </div>
      <p className={styles.notice} aria-live="polite">
        {message} {data?.notice}
        {data?.source && ` Fonte: ${data.source}.`} Itens marcados como “demo” são fictícios.
      </p>
    </section>
  )
}
