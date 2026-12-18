import { decimal, money } from '../lib/format.ts'
import type { IncomeAnalysis } from '../types/pf.ts'
import styles from './IncomePanel.module.css'

const GROUPS = {
  essenciais: 'Essenciais',
  estilo_de_vida: 'Estilo de vida',
  poupanca: 'Sobra para poupar',
}

type RowProps = { label: string; percent: string; limit: string; ok: boolean; floor?: boolean }

function Row({ label, percent, limit, ok, floor }: RowProps) {
  const status = ok ? 'Equilibrada' : floor ? 'Abaixo do ideal' : 'Acima do ideal'
  return (
    <li className={ok ? undefined : styles.over}>
      <span>{label}</span>
      <span className={styles.track} aria-hidden="true">
        <span style={{ width: `${Math.min(100, Number(percent))}%` }} />
        <i style={{ left: `${Math.min(100, Number(limit))}%` }} />
      </span>
      <span>
        <strong>{decimal(percent)}%</strong> · {floor ? 'mín.' : 'até'} {decimal(limit)}%
      </span>
      <em>{status}</em>
    </li>
  )
}

export function IncomePanel({ data, name }: { data: IncomeAnalysis; name: (id: string) => string }) {
  const months = data.months_considered
  return (
    <section aria-labelledby="renda-fatura" className={styles.panel}>
      <h2 id="renda-fatura">Sua fatura x sua renda</h2>
      <p className={styles.big}>
        <strong>{decimal(data.committed_percent)}%</strong> do salário vai para a fatura
      </p>
      <p>
        {money(data.monthly_total)} de {money(data.monthly_income)}
        {months > 1 ? ` (média de ${months} meses)` : ''}. Sobra: {money(data.remaining)}.
      </p>
      <h3>Por grupo</h3>
      <ul>
        {data.groups.map((g) => (
          <Row
            key={g.name}
            label={GROUPS[g.name]}
            percent={g.percent}
            limit={g.limit_percent}
            ok={g.status === 'equilibrada'}
            floor={g.name === 'poupanca'}
          />
        ))}
      </ul>
      <h3>Por categoria</h3>
      <ul>
        {data.categories.map((c) => (
          <Row
            key={c.name}
            label={name(c.name)}
            percent={c.percent}
            limit={c.limit_percent}
            ok={c.status === 'equilibrada'}
          />
        ))}
      </ul>
      <p className={styles.note}>{data.note}</p>
    </section>
  )
}
