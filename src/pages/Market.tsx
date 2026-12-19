import { LearnBanner } from '../components/LearnBanner.tsx'
import { DataTable } from '../components/Results.tsx'
import { ColdStartNotice, ErrorState } from '../components/UploadStatus.tsx'
import { changeText, useMarket } from '../lib/market.ts'
import type { GroupKey, MarketRow } from '../lib/market.ts'
import styles from './Market.module.css'

function Change({ value }: { value: number | null }) {
  const tone = value === null || value === 0 ? undefined : value > 0 ? styles.up : styles.down
  return <span className={tone}>{changeText(value)}</span>
}

function Group({ id, title }: { id: GroupKey; title: string }) {
  const { data, error, loading, reload } = useMarket(id)

  return (
    <section aria-labelledby={`mercado-${id}`} className={styles.group}>
      <div className={styles.head}>
        <h2 id={`mercado-${id}`}>{title}</h2>
        {data?.demo && <span className={styles.demo}>Demonstração: valores fictícios</span>}
        <button type="button" onClick={reload} disabled={loading} aria-label={`Atualizar ${title}`}>
          {loading ? 'Atualizando…' : 'Atualizar'}
        </button>
      </div>
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && (
        <>
          <p role="status">Carregando…</p>
          <ColdStartNotice />
        </>
      )}
      {data && (
        <>
          {data.failure && <p role="alert">{data.failure}</p>}
          <DataTable
            caption={`${title}: valores`}
            rows={data.rows}
            columns={[
              { header: 'Nome', cell: (r) => r.name },
              { header: 'Valor', cell: (r) => r.value ?? '—', numeric: true },
              // O Banco Central não informa variação para os indicadores.
              ...(id === 'currencies'
                ? [
                    {
                      header: 'Variação',
                      cell: (r: MarketRow) => <Change value={r.change} />,
                      numeric: true,
                    },
                  ]
                : []),
            ]}
          />
        </>
      )}
    </section>
  )
}

export function Market({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <>
      <h1>Mercado</h1>
      <p>Dados do Banco Central e da AwesomeAPI. Informativo, não é recomendação.</p>
      <Group id="currencies" title="Câmbio e cripto" />
      <Group id="indicators" title="Indicadores" />
      <LearnBanner onNavigate={onNavigate} />
    </>
  )
}
