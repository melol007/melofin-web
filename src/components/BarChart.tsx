import styles from './BarChart.module.css'

export type Bar = { label: string; value: number; text: string }

type Props = { label: string; bars: Bar[] }

/**
 * Barras horizontais de uma só cor, proporcionais ao maior valor. O rótulo e o valor são texto da
 * página, para não encolherem em telas estreitas; valores negativos ficam sem barra.
 */
export function BarChart({ label, bars }: Props) {
  const highest = Math.max(0, ...bars.map((bar) => bar.value))
  return (
    <figure className={styles.chart}>
      <figcaption>{label}</figcaption>
      <ul>
        {bars.map((bar) => (
          <li key={bar.label}>
            <span className={styles.label}>{bar.label}</span>
            <span className={styles.value}>{bar.text}</span>
            <svg width="100%" height="10" aria-hidden="true">
              {bar.value > 0 && (
                <rect width={`${(bar.value / highest) * 100}%`} height="10" rx="4" />
              )}
            </svg>
          </li>
        ))}
      </ul>
    </figure>
  )
}
