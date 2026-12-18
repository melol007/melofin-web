import type { ReactNode } from 'react'
import styles from './Results.module.css'

export function SummaryCards({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className={styles.cards}>
      {items.map((item) => (
        <div key={item.label}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

// A API usa hoje só "human_review_required"; um valor novo aparece como veio.
const SEVERITIES: Record<string, { label: string; tone: string }> = {
  human_review_required: { label: 'Revisão humana', tone: styles.warning },
}

export function SeverityBadge({ severity }: { severity: string }) {
  const known = Object.hasOwn(SEVERITIES, severity) ? SEVERITIES[severity] : undefined
  return (
    <span className={`${styles.badge} ${known?.tone ?? styles.neutral}`}>
      {known?.label ?? severity}
    </span>
  )
}

export type Column<T> = {
  header: string
  cell: (row: T) => ReactNode
  numeric?: boolean
  /** Chave de ordenação: o cabeçalho vira botão quando a tabela recebe onSort. */
  sort?: string
}

export type Sorting = { key: string; descending: boolean }

type TableProps<T> = {
  sorting?: Sorting
  onSort?: (key: string) => void
  caption: string
  columns: Column<T>[]
  rows: T[]
  empty?: string
}

/** Em telas estreitas cada linha vira um bloco; os "role" preservam a semântica de tabela. */
export function DataTable<T>({
  caption,
  columns,
  rows,
  empty,
  sorting,
  onSort,
}: TableProps<T>) {
  return (
    <table className={styles.table} role="table">
      <caption>{caption}</caption>
      <thead role="rowgroup">
        <tr role="row">
          {columns.map((column) => (
            <th
              key={column.header}
              scope="col"
              role="columnheader"
              className={column.numeric ? styles.numeric : undefined}
              aria-sort={
                sorting && column.sort === sorting.key
                  ? sorting.descending
                    ? 'descending'
                    : 'ascending'
                  : undefined
              }
            >
              {onSort && column.sort ? (
                <button type="button" className={styles.sort} onClick={() => onSort(column.sort!)}>
                  {column.header}
                  {sorting?.key === column.sort && (sorting.descending ? ' ↓' : ' ↑')}
                </button>
              ) : (
                column.header
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.length === 0 && (
          <tr role="row">
            <td role="cell" colSpan={columns.length}>
              {empty ?? 'Nenhum registro.'}
            </td>
          </tr>
        )}
        {rows.map((row, index) => (
          // As linhas não mudam de ordem depois que a resposta chega.
          <tr key={index} role="row">
            {columns.map((column) => (
              <td
                key={column.header}
                role="cell"
                data-label={column.header}
                className={column.numeric ? styles.numeric : undefined}
              >
                {column.cell(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
