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

  return (
    <section className={styles.ticker} aria-label="Cotações">
      <div aria-live="polite" className={styles.content}>
        {state.kind === 'loading' && (
          <p>
            {slow
              ? 'A API está acordando. O primeiro acesso pode levar cerca de um minuto.'
              : 'Carregando cotações…'}
          </p>
        )}
        {state.kind === 'error' && <p>Cotação indisponível.</p>}
        {state.kind === 'ready' && (
          <>
            {state.data.mode === 'demonstration' && (
              <strong className={styles.badge}>Modo demonstração</strong>
            )}
            {state.data.quotes.length === 0 && <p>Cotação indisponível.</p>}
            <ul>
              {state.data.quotes.map((quote) => (
                <li
                  key={quote.symbol}
                  title={
                    quote.market_time
                      ? `Referência: ${dateTime.format(new Date(quote.market_time))}`
                      : undefined
                  }
                >
                  <span className={styles.symbol}>{quote.symbol}</span>
                  {quote.price === null || quote.status === 'unavailable' ? (
                    <span>cotação indisponível</span>
                  ) : (
                    <>
                      <span>{brl.format(Number(quote.price))}</span>
                      {quote.change_percent !== null && (
                        <span>{percent.format(Number(quote.change_percent))}%</span>
                      )}
                      {quote.status !== 'demo' && (
                        <small>{STATUS_LABEL[quote.status]}</small>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
            <p className={styles.notice}>
              {state.data.notice}
              {state.data.source && ` Fonte: ${state.data.source}.`}
            </p>
          </>
        )}
      </div>
      {state.kind !== 'loading' && (
        <button type="button" onClick={refresh}>
          Atualizar
        </button>
      )}
    </section>
  )
}
