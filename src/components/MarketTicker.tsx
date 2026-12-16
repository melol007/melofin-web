import { useEffect, useState } from 'react'
import styles from './MarketTicker.module.css'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const percent = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
})
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

// Câmbio e Bitcoin vêm direto da AwesomeAPI (pública, sem chave).
const URL_RATES = 'https://economia.awesomeapi.com.br/last/USD-BRL,EUR-BRL,GBP-BRL,CAD-BRL,BTC-BRL,ETH-BRL'
const RATES_KEY = 'melofin:cambio:2'
const RATES_TTL_MS = 5 * 60_000 // mesmo prazo do cache da própria fonte
const RATES = [
  { key: 'USDBRL', symbol: 'DÓLAR' },
  { key: 'EURBRL', symbol: 'EURO' },
  { key: 'GBPBRL', symbol: 'LIBRA' },
  { key: 'CADBRL', symbol: 'DÓLAR CANADENSE' },
  { key: 'BTCBRL', symbol: 'BITCOIN' },
  { key: 'ETHBRL', symbol: 'ETHEREUM' },
]

type Rate = { symbol: string; price: number; change: number; time: number }
type Rates = { savedAt: number; items: Rate[]; stale?: boolean }

// Valor fixo, sem fonte automática: atualizar aqui quando a taxa mudar.
const SELIC = '13,75% a.a.'

// sessionStorage pode lançar erro em alguns modos de privacidade.
function readRates(): Rates | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(RATES_KEY) ?? 'null') as Rates | null
    return Array.isArray(saved?.items) ? saved : null
  } catch {
    return null
  }
}

async function fetchRates(signal: AbortSignal): Promise<Rates> {
  const response = await fetch(URL_RATES, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    referrerPolicy: 'no-referrer',
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const data = (await response.json()) as Record<string, Record<string, string> | undefined>
  const items = RATES.flatMap(({ key, symbol }) => {
    const price = Number(data[key]?.bid)
    const change = Number(data[key]?.pctChange)
    const time = Number(data[key]?.timestamp) * 1000
    return price > 0 && Number.isFinite(change) && time > 0
      ? [{ symbol, price, change, time }]
      : []
  })
  if (items.length === 0) throw new Error('Resposta inesperada')
  const rates = { savedAt: Date.now(), items }
  try {
    sessionStorage.setItem(RATES_KEY, JSON.stringify(rates))
  } catch {
    // sem cache: a próxima visita busca de novo
  }
  return rates
}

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

type ItemsProps = { rates: Rates | null | undefined; copy?: boolean }

function Items({ rates, copy }: ItemsProps) {
  return (
    <ul className={copy ? styles.copy : undefined} aria-hidden={copy || undefined}>
      {RATES.map(({ symbol }) => {
        const rate = rates?.items.find((item) => item.symbol === symbol)
        return (
          <li
            key={symbol}
            title={rate ? `Referência: ${dateTime.format(rate.time)}` : undefined}
          >
            <strong>{symbol}</strong>
            {rate ? (
              <>
                <span>{brl.format(rate.price)}</span>
                <Change value={rate.change} />
                {rates?.stale && <small>desatualizada</small>}
              </>
            ) : (
              <span>{rates === undefined ? 'carregando…' : 'cotação indisponível'}</span>
            )}
          </li>
        )
      })}
      <li>
        <strong>SELIC</strong>
        <span>{SELIC}</span>
      </li>
    </ul>
  )
}

export function MarketTicker() {
  const [request, setRequest] = useState(0)
  const [paused, setPaused] = useState(false)
  // undefined: carregando; null: indisponível.
  const [rates, setRates] = useState<Rates | null | undefined>(() => readRates() ?? undefined)

  useEffect(() => {
    const saved = readRates()
    if (request === 0 && saved && Date.now() - saved.savedAt < RATES_TTL_MS) return
    const controller = new AbortController()
    fetchRates(controller.signal)
      .then(setRates)
      .catch(() => {
        // Sem rede: mostra o último valor desta sessão, identificado como desatualizado.
        if (!controller.signal.aborted) setRates(saved ? { ...saved, stale: true } : null)
      })
    return () => controller.abort()
  }, [request])

  return (
    <section className={styles.ticker} aria-label="Cotações">
      <div className={styles.strip}>
        <div className={styles.viewport}>
          <div className={paused ? `${styles.track} ${styles.paused}` : styles.track}>
            <Items rates={rates} />
            <Items rates={rates} copy />
          </div>
        </div>
        <div className={styles.controls}>
          <span className={styles.badge}>Câmbio/Cripto: AwesomeAPI</span>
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
            onClick={() => setRequest((n) => n + 1)}
          >
            <Icon name="reload" />
          </button>
        </div>
      </div>
    </section>
  )
}
