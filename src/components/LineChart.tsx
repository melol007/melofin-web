import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import styles from './LineChart.module.css'

export type Series = {
  name: string
  color: string
  /** Padrão do tracejado: a identidade não depende só da cor. */
  dash?: string
  /** Valor em cada mês, a partir do mês 0. */
  values: number[]
}

const HEIGHT = 260
const PAD = { top: 12, right: 12, bottom: 28, left: 64 }

const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

/** Próximo valor "redondo" acima do máximo, para os rótulos do eixo. */
function ceiling(value: number) {
  const unit = 10 ** Math.floor(Math.log10(value || 1))
  return [1, 2, 2.5, 4, 5, 8, 10].map((n) => n * unit).find((n) => n >= value)!
}

type Props = {
  label: string
  series: Series[]
  format: (value: number) => string
  /** Texto para o mês posterior ao fim de uma série. */
  missing?: string
}

export function LineChart({ label, series, format, missing = 'quitado' }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(640)
  const [month, setMonth] = useState<number | null>(null)

  // Desenha no tamanho real, para o texto não encolher em telas estreitas.
  useEffect(() => {
    const element = box.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const last = Math.max(1, ...series.map((s) => s.values.length - 1))
  const top = ceiling(Math.max(...series.flatMap((s) => s.values)))
  const inner = Math.max(1, width - PAD.left - PAD.right)
  const x = (index: number) => PAD.left + (index / last) * inner
  const y = (value: number) => PAD.top + (1 - value / top) * (HEIGHT - PAD.top - PAD.bottom)
  const ticks = [0, 0.5, 1].map((share) => share * top)
  const months = [0, Math.round(last / 2), last]

  const clamp = (value: number) => Math.min(last, Math.max(0, value))

  function point(event: PointerEvent<SVGSVGElement>) {
    const offset = event.clientX - event.currentTarget.getBoundingClientRect().left
    setMonth(clamp(Math.round(((offset - PAD.left) / inner) * last)))
  }

  function keys(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1, PageDown: -12, PageUp: 12 }[event.key]
    if (step === undefined) return
    event.preventDefault()
    setMonth((current) => clamp((current ?? 0) + step))
  }

  return (
    <figure className={styles.chart}>
      <figcaption>{label}</figcaption>
      {series.length > 1 && (
        <ul className={styles.legend}>
          {series.map((s) => (
            <li key={s.name}>
              <svg width="24" height="8" aria-hidden="true">
                <path
                  d="M0 4h24"
                  stroke={s.color}
                  strokeWidth="2"
                  strokeDasharray={s.dash}
                />
              </svg>
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <div ref={box}>
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`${label}. Use as setas para ler mês a mês.`}
          tabIndex={0}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={() => setMonth(null)}
          onBlur={() => setMonth(null)}
          onKeyDown={keys}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line className={styles.grid} x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} />
              <text className={styles.tick} x={PAD.left - 8} y={y(tick) + 4} textAnchor="end">
                {compact.format(tick)}
              </text>
            </g>
          ))}
          {months.map((value, index) => (
            <text
              key={index}
              className={styles.tick}
              x={x(value)}
              y={HEIGHT - 8}
              textAnchor={index === 0 ? 'start' : index === 2 ? 'end' : 'middle'}
            >
              mês {value}
            </text>
          ))}
          {series.map((s) => (
            <polyline
              key={s.name}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeDasharray={s.dash}
              points={s.values.map((value, index) => `${x(index)},${y(value)}`).join(' ')}
            />
          ))}
          {month !== null && (
            <>
              <line className={styles.cursor} x1={x(month)} x2={x(month)} y1={PAD.top} y2={HEIGHT - PAD.bottom} />
              {series.map(
                (s) =>
                  month < s.values.length && (
                    <circle key={s.name} className={styles.dot} cx={x(month)} cy={y(s.values[month])} r="4" fill={s.color} />
                  ),
              )}
            </>
          )}
        </svg>
      </div>
      <p className={styles.readout} aria-live="polite">
        {month === null
          ? 'Passe o cursor ou toque no gráfico para ver os valores de um mês.'
          : `Mês ${month}: ` +
            series
              .map((s) => `${s.name} ${month < s.values.length ? format(s.values[month]) : missing}`)
              .join(' · ')}
      </p>
    </figure>
  )
}
