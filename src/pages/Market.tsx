import { DataTable } from '../components/Results.tsx'
import { ColdStartNotice, ErrorState } from '../components/UploadStatus.tsx'
import { changeText, moment, STATUS, useMarket } from '../lib/market.ts'
import type { GroupKey } from '../lib/market.ts'
import styles from './Market.module.css'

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
          <p>
            <strong>Fonte:</strong> {data.source}. {data.note}
          </p>
          {data.failure && <p role="alert">{data.failure}</p>}
          <DataTable
            caption={`${title}: valores`}
            rows={data.rows}
            columns={[
              { header: 'Nome', cell: (r) => r.name },
              { header: 'Valor', cell: (r) => r.value ?? '—', numeric: true },
              { header: 'Variação', cell: (r) => changeText(r.change), numeric: true },
              { header: 'Unidade', cell: (r) => r.unit },
              { header: 'Referência da fonte', cell: (r) => r.reference ?? '—' },
              { header: 'Consultado em', cell: (r) => moment(r.fetchedAt) ?? '—' },
              { header: 'Situação', cell: (r) => STATUS[r.status] },
            ]}
          />
        </>
      )}
    </section>
  )
}

export function Market() {
  return (
    <>
      <h1>Mercado</h1>
      <p>
        Indicadores e cotações que a API da MeloFin entrega, com fonte e horário. Nada é em tempo
        real nem é recomendação. “Demonstração” indica valores fictícios; “Indisponível” fica sem
        valor.
      </p>
      <Group id="indicators" title="Indicadores" />
      <Group id="currencies" title="Moedas e criptomoedas" />
      <Group id="stocks" title="Ações" />
    </>
  )
}
