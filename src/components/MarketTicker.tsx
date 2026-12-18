import { useState } from 'react'
import { changeText, useMarket } from '../lib/market.ts'
import type { MarketRow } from '../lib/market.ts'
import styles from './MarketTicker.module.css'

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
  return <span className={tone}>{changeText(value)}</span>
}

type ItemsProps = { rows: MarketRow[]; pending: string[]; copy?: boolean }

function Items({ rows, pending, copy }: ItemsProps) {
  return (
    <ul className={copy ? styles.copy : undefined} aria-hidden={copy || undefined}>
      {rows.map((row) => (
        <li key={row.id} title={row.reference ? `Referência: ${row.reference}` : undefined}>
          <strong>{row.short}</strong>
          <span>{row.value ?? 'indisponível'}</span>
          {row.change !== null && <Change value={row.change} />}
          {row.status === 'demo' && <small>demo</small>}
          {row.status === 'stale' && <small>desatualizada</small>}
        </li>
      ))}
      {pending.map((text) => (
        <li key={text}>
          <span>{text}</span>
        </li>
      ))}
    </ul>
  )
}

// Só os indicadores que fazem sentido numa faixa; os demais ficam na área de Mercado.
const TICKER_INDICATORS = ['selic_target', 'cdi']

export function MarketTicker({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [paused, setPaused] = useState(false)
  const currencies = useMarket('currencies')
  const indicators = useMarket('indicators')

  const rows = [
    ...(currencies.data?.rows ?? []),
    ...(indicators.data?.rows.filter((row) => TICKER_INDICATORS.includes(row.id)) ?? []),
  ]
  const pending = [
    !currencies.data && (currencies.loading ? 'carregando câmbio…' : 'câmbio indisponível'),
    !indicators.data && (indicators.loading ? 'carregando Selic…' : 'Selic indisponível'),
  ].filter((text) => text !== false)
  const sources = [
    currencies.data && `Câmbio/Cripto: ${currencies.data.demo ? 'DEMONSTRAÇÃO' : currencies.data.source}`,
    indicators.data && `Selic/CDI: ${indicators.data.demo ? 'DEMONSTRAÇÃO' : 'Banco Central'}`,
    // Os valores anteriores continuam na faixa; o aviso diz que são antigos.
    (currencies.data && currencies.error) || (indicators.data && indicators.error)
      ? 'Falha ao atualizar'
      : null,
  ].filter(Boolean)

  function reload() {
    currencies.reload()
    indicators.reload()
  }

  return (
    <section className={styles.ticker} aria-label="Cotações">
      <div className={styles.strip}>
        <div className={styles.viewport}>
          <div className={paused ? `${styles.track} ${styles.paused}` : styles.track}>
            <Items rows={rows} pending={pending} />
            <Items rows={rows} pending={pending} copy />
          </div>
        </div>
        <div className={styles.controls}>
          <a
            className={styles.badge}
            href="/mercado"
            title="Ver fonte e horário de cada valor"
            onClick={(event) => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return
              event.preventDefault()
              onNavigate('/mercado')
            }}
          >
            {sources.map((text) => (
              <span key={String(text)}>{text}</span>
            ))}
            <span>Ver Mercado</span>
          </a>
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
            onClick={reload}
          >
            <Icon name="reload" />
          </button>
        </div>
      </div>
    </section>
  )
}
