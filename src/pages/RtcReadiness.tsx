import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { FileDropzone } from '../components/FileDropzone.tsx'
import { DataTable, SeverityBadge, SummaryCards } from '../components/Results.tsx'
import { EmptyState, UploadStatus } from '../components/UploadStatus.tsx'
import type { Status } from '../components/UploadStatus.tsx'
import { api, ApiError } from '../lib/apiClient.ts'
import { downloadCsv } from '../lib/csv.ts'
import type { RTCCheckResponse } from '../types/api.ts'

const STATUS: Record<RTCCheckResponse['status'], string> = {
  alerts: 'Há itens para revisão humana.',
  no_alerts_from_applied_rules:
    'As regras aplicadas não geraram alertas. Isso não significa que o documento está em conformidade.',
  no_applicable_rules: 'Nenhuma regra do catálogo se aplica a este documento nesta data.',
}

const ALERTS: Record<RTCCheckResponse['alerts'][number]['code'], string> = {
  required_field_missing: 'Campo exigido ausente',
  scope_undetermined: 'Alcance da regra não determinado',
  items_not_available: 'Itens não disponíveis',
}

const CONTEXT: Record<string, string> = {
  crt: 'Regime tributário do emitente (CRT)',
  finNFe: 'Finalidade da nota (finNFe)',
  idDest: 'Destino da operação (idDest)',
}

const date = (iso: string | null) => (iso === null ? '—' : iso.split('-').reverse().join('/'))

const items = (list: number[]) => (list.length ? list.join(', ') : 'Documento')

function exportAlerts(result: RTCCheckResponse) {
  downloadCsv(
    'melofin-alertas-rtc.csv',
    ['Regra', 'Revisão', 'Alerta', 'Itens', 'Mensagem', 'Ato', 'Dispositivo', 'Fonte'],
    result.alerts.map((alert) => [
      alert.rule.rule_id,
      alert.rule.revision,
      ALERTS[alert.code] ?? alert.code,
      items(alert.items),
      alert.message,
      alert.rule.source.act,
      alert.rule.source.provision,
      alert.rule.source.url,
    ]),
  )
}

function Result({ result }: { result: RTCCheckResponse }) {
  return (
    <div style={{ display: 'grid', gap: 'var(--space-8)', gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <p>
        <strong>{STATUS[result.status] ?? result.status}</strong>
      </p>

      <SummaryCards
        items={[
          { label: 'Data de referência', value: date(result.reference_date) },
          { label: 'Itens', value: result.item_count },
          { label: 'Regras aplicadas', value: result.applied_rules.length },
          { label: 'Alertas', value: result.alerts.length },
        ]}
      />
      <p>
        Data{' '}
        {result.reference_date_source === 'informed'
          ? 'informada por você'
          : 'de emissão do documento'}
        . Modelo {result.model}. Catálogo de regras versão {result.catalog_version}.
      </p>

      <DataTable
        caption="Itens para revisão humana"
        empty="Nenhum alerta gerado pelas regras aplicadas."
        rows={result.alerts}
        columns={[
          { header: 'Severidade', cell: (alert) => <SeverityBadge severity={alert.severity} /> },
          { header: 'Alerta', cell: (alert) => ALERTS[alert.code] ?? alert.code },
          { header: 'Itens', cell: (alert) => items(alert.items) },
          { header: 'Mensagem', cell: (alert) => alert.message },
          { header: 'Regra', cell: (alert) => <code>{alert.rule.rule_id}</code> },
        ]}
      />

      <DataTable
        caption="Regras aplicadas"
        empty="Nenhuma regra aplicada."
        rows={result.applied_rules}
        columns={[
          {
            header: 'Regra',
            cell: (rule) => (
              <>
                <code>{rule.rule_id}</code> (rev. {rule.revision})
              </>
            ),
          },
          { header: 'Tributos', cell: (rule) => rule.taxes.join(', ') },
          {
            header: 'Vigência',
            cell: (rule) => `${date(rule.effective_from)} a ${date(rule.effective_to)}`,
          },
          { header: 'Alcance', cell: (rule) => rule.scope },
          {
            header: 'Fonte oficial',
            cell: (rule) => (
              <>
                <a href={rule.source.url} target="_blank" rel="noreferrer">
                  {rule.source.act}
                </a>
                <br />
                {rule.source.provision}
                <br />
                Consultada em {date(rule.source.consulted_on)}
              </>
            ),
          },
        ]}
      />

      <DataTable
        caption="Dados lidos do documento"
        empty="A API não identificou dados de contexto."
        rows={Object.entries(result.context)}
        columns={[
          { header: 'Campo', cell: ([key]) => CONTEXT[key] ?? key },
          { header: 'Código', cell: ([, value]) => value },
        ]}
      />

      <p>
        <button
          type="button"
          disabled={result.alerts.length === 0}
          onClick={() => exportAlerts(result)}
        >
          Exportar alertas (CSV)
        </button>
      </p>

      <section aria-labelledby="limites">
        <h2 id="limites">Limites desta análise</h2>
        <ul>
          {result.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export function RtcReadiness({ onUsed }: { onUsed?: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [referenceDate, setReferenceDate] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [result, setResult] = useState<RTCCheckResponse | null>(null)
  const [error, setError] = useState('')
  const pending = useRef<AbortController | null>(null)

  useEffect(() => () => pending.current?.abort(), [])

  /** Qualquer mudança na entrada invalida o resultado anterior. */
  function reset() {
    pending.current?.abort()
    setResult(null)
    setError('')
    setStatus('idle')
  }

  function clear() {
    reset()
    setFile(null)
    setReferenceDate('')
  }

  async function check() {
    if (!file) return
    reset()
    const controller = new AbortController()
    pending.current = controller
    setStatus('processing')
    try {
      const response = await api.checkRtc(file, referenceDate || undefined, controller.signal)
      if (controller.signal.aborted) return
      setResult(response)
      setStatus('success')
      onUsed?.()
    } catch (failure) {
      if (controller.signal.aborted) return
      setError(failure instanceof ApiError ? failure.message : 'Ocorreu um erro inesperado.')
      setStatus('error')
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void check()
  }

  return (
    <>
      <h1>RTC Readiness</h1>
      <p>
        Envie uma NF-e ou NFC-e em XML para ver alertas da Reforma Tributária do Consumo. O catálogo
        é limitado, não calcula tributos e não conclui conformidade. Prefira dados fictícios ou
        anonimizados.
      </p>
      <form onSubmit={submit}>
        <FileDropzone
          label="XML da nota"
          accept={['.xml']}
          file={file}
          onSelect={(next) => {
            reset()
            setFile(next)
          }}
        />
        <p>
          <label>
            Data de referência (opcional){' '}
            <input
              type="date"
              value={referenceDate}
              onChange={(event) => {
                reset()
                setReferenceDate(event.target.value)
              }}
            />
          </label>
          <br />
          <small>Sem data, a API usa a data de emissão do documento.</small>
        </p>
        <p>
          <button type="submit" disabled={!file || status === 'processing'}>
            Verificar
          </button>{' '}
          <button type="button" disabled={!file && !referenceDate} onClick={clear}>
            Limpar
          </button>
        </p>
      </form>
      <UploadStatus status={status} error={error} onRetry={() => void check()} />
      {result && <Result result={result} />}
      {status === 'idle' && (
        <EmptyState title="Nenhum resultado ainda">
          Escolha um arquivo e clique em Verificar.
        </EmptyState>
      )}
    </>
  )
}
