import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { FileDropzone } from '../components/FileDropzone.tsx'
import { DataTable, SummaryCards } from '../components/Results.tsx'
import { EmptyState, UploadStatus } from '../components/UploadStatus.tsx'
import type { Status } from '../components/UploadStatus.tsx'
import { api, ApiError } from '../lib/apiClient.ts'
import type { JournalOptions } from '../lib/apiClient.ts'
import { downloadCsv } from '../lib/csv.ts'
import type { JournalAnalysisResponse as Response } from '../types/api.ts'

const CODES: Record<string, string> = {
  exact_duplicate: 'Lançamentos idênticos',
  repeated_document: 'Documento repetido',
  high_amount_outlier: 'Valor atípico (escore z modificado)',
  weekend_entry: 'Lançamento em fim de semana',
  round_amount: 'Valor redondo',
  counterparty_concentration: 'Concentração por contraparte',
  account_concentration: 'Concentração por conta',
}

const ISSUES: Record<string, string> = {
  column_count_mismatch: 'Número de colunas diferente do cabeçalho',
  invalid_date: 'Data inválida',
  invalid_amount: 'Valor inválido',
}

const COLUMNS = [
  { key: 'date_column', field: 'date', label: 'Data' },
  { key: 'amount_column', field: 'amount', label: 'Valor' },
  { key: 'description_column', field: 'description', label: 'Descrição' },
  { key: 'document_column', field: 'document', label: 'Documento' },
  { key: 'counterparty_column', field: 'counterparty', label: 'Contraparte' },
  { key: 'account_column', field: 'account', label: 'Conta' },
] as const

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 })
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 2 })
const money = (value: string) => brl.format(value as `${number}`)
const date = (iso: string) => iso.split('-').reverse().join('/')
const describe = (code: string) => CODES[code] ?? code

function metric(finding: Response['findings'][number]) {
  if (!finding.metric) return '—'
  const value = Number(finding.metric)
  return finding.code.endsWith('_concentration') ? percent.format(value) : number.format(value)
}

function lines(finding: Response['findings'][number]) {
  const hidden = finding.line_count - finding.lines.length
  return finding.lines.join(', ') + (hidden > 0 ? ` e mais ${hidden}` : '')
}

/** Papel de trabalho: identificação, parâmetros, exceções, amostra e Benford. */
function exportWorkpaper(result: Response) {
  const { parameters, benford } = result
  downloadCsv(
    'melofin-workpaper-auditoria.csv',
    ['Seção', 'Item', 'Valor', 'Detalhe'],
    [
      ['Arquivo', 'SHA-256', result.file_sha256, ''],
      ['Arquivo', 'Linhas analisadas', result.rows_analyzed, ''],
      ['Arquivo', 'Linhas rejeitadas', result.rows_rejected, ''],
      ['Arquivo', 'Total absoluto', money(result.total_absolute), ''],
      ['Parâmetro', 'Seed', parameters.seed, ''],
      ['Parâmetro', 'Tamanho da amostra', parameters.sample_size, ''],
      ['Parâmetro', 'Limite do escore z', number.format(Number(parameters.outlier_threshold)), ''],
      ['Parâmetro', 'Múltiplo redondo', number.format(Number(parameters.round_multiple)), ''],
      [
        'Parâmetro',
        'Limite de concentração',
        percent.format(Number(parameters.concentration_threshold)),
        '',
      ],
      ...result.findings.map((f) => ['Exceção', describe(f.code), metric(f), `Linhas ${lines(f)}`]),
      ...result.not_evaluated.map((code) => ['Não avaliado', describe(code), '', '']),
      ...result.row_issues.map((i) => ['Linha rejeitada', i.line, ISSUES[i.code] ?? i.code, '']),
      ...result.sample.map((s) => ['Amostra', `Linha ${s.line}`, money(s.amount), date(s.date)]),
      ...benford.observed.map((observed, index) => [
        'Benford',
        `Dígito ${index + 1}`,
        percent.format(Number(observed)),
        `Esperado ${percent.format(Number(benford.expected[index]))}`,
      ]),
      ...result.limitations.map((text) => ['Limitação', text, '', '']),
    ],
  )
}

function Result({ result }: { result: Response }) {
  const { benford, parameters } = result
  return (
    <div style={{ display: 'grid', gap: 'var(--space-8)', gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <SummaryCards
        items={[
          { label: 'Linhas analisadas', value: result.rows_analyzed },
          { label: 'Linhas rejeitadas', value: result.rows_rejected },
          { label: 'Total absoluto', value: money(result.total_absolute) },
          { label: 'Exceções', value: result.finding_count },
          { label: 'Itens na amostra', value: result.sample.length },
        ]}
      />

      <DataTable
        caption="Sinais para revisão"
        empty="Nenhum sinal nas verificações realizadas."
        rows={result.findings}
        columns={[
          { header: 'Verificação', cell: (f) => describe(f.code) },
          { header: 'Linhas do CSV', cell: lines },
          { header: 'Medida', cell: metric, numeric: true },
        ]}
      />
      {result.not_evaluated.length > 0 && (
        <p>Sem dados suficientes para: {result.not_evaluated.map(describe).join(', ')}.</p>
      )}

      <DataTable
        caption={`Amostra (seed ${parameters.seed})`}
        empty="Nenhum item amostrado."
        rows={result.sample}
        columns={[
          { header: 'Linha', cell: (s) => s.line },
          { header: 'Data', cell: (s) => date(s.date) },
          { header: 'Valor', cell: (s) => money(s.amount), numeric: true },
        ]}
      />

      {benford.status === 'exploratory_signal' ? (
        <DataTable
          caption="Primeiro dígito (Benford, exploratório)"
          rows={benford.observed.map((observed, index) => ({ digit: index + 1, observed }))}
          columns={[
            { header: 'Dígito', cell: (row) => row.digit },
            {
              header: 'Observado',
              cell: (row) => percent.format(Number(row.observed)),
              numeric: true,
            },
            {
              header: 'Esperado',
              cell: (row) => percent.format(Number(benford.expected[row.digit - 1])),
              numeric: true,
            },
          ]}
        />
      ) : (
        <p>Benford: dados insuficientes ({benford.rows} valores). {benford.note}</p>
      )}

      {result.row_issues.length > 0 && (
        <DataTable
          caption="Linhas rejeitadas"
          rows={result.row_issues}
          columns={[
            { header: 'Linha', cell: (i) => i.line },
            { header: 'Motivo', cell: (i) => ISSUES[i.code] ?? i.code },
          ]}
        />
      )}

      <p>
        <button type="button" onClick={() => exportWorkpaper(result)}>
          Exportar workpaper (CSV)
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

const DEFAULTS = {
  seed: '0',
  sample_size: '25',
  outlier_threshold: '3,5',
  round_multiple: '1000',
  concentration: '20',
}

const decimal = (text: string) => text.trim().replace(',', '.')

export function AuditLens({ onUsed }: { onUsed?: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [params, setParams] = useState(DEFAULTS)
  const [options, setOptions] = useState<JournalOptions>({})
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [invalidFields, setInvalidFields] = useState<string[]>([])
  const [status, setStatus] = useState<Status>('idle')
  const [result, setResult] = useState<Response | null>(null)
  const [error, setError] = useState('')
  const pending = useRef<AbortController | null>(null)

  useEffect(() => () => pending.current?.abort(), [])

  function reset() {
    pending.current?.abort()
    setResult(null)
    setError('')
    setInvalidFields([])
    setStatus('idle')
  }

  function set(key: keyof JournalOptions, value: string) {
    reset()
    setOptions((current) => ({ ...current, [key]: value || undefined }))
  }

  function clear() {
    reset()
    setFile(null)
    setParams(DEFAULTS)
    setOptions({})
    setOptionsOpen(false)
  }

  async function analyze() {
    if (!file) return
    reset()
    const controller = new AbortController()
    pending.current = controller
    setStatus('processing')
    try {
      const response = await api.analyzeJournal(
        file,
        {
          ...options,
          seed: Number(params.seed),
          sample_size: Number(params.sample_size),
          outlier_threshold: decimal(params.outlier_threshold),
          round_multiple: decimal(params.round_multiple),
          concentration_threshold: String(Number(decimal(params.concentration)) / 100),
        },
        controller.signal,
      )
      if (controller.signal.aborted) return
      setResult(response)
      setStatus('success')
      onUsed?.()
    } catch (failure) {
      if (controller.signal.aborted) return
      let message = 'Ocorreu um erro inesperado.'
      if (failure instanceof ApiError) {
        message = failure.message
        if (failure.status === 422) setOptionsOpen(true)
        setInvalidFields(failure.fields)
        const names = COLUMNS.filter((c) => failure.fields.includes(c.field)).map((c) => c.label)
        if (names.length) message += ` Informe a coluna de: ${names.join(', ')}.`
      }
      setError(message)
      setStatus('error')
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void analyze()
  }

  const param = (label: string, key: keyof typeof DEFAULTS, pattern: string) => (
    <label>
      {label}{' '}
      <input
        required
        inputMode="decimal"
        pattern={pattern}
        size={10}
        value={params[key]}
        onChange={(e) => {
          reset()
          setParams((current) => ({ ...current, [key]: e.target.value }))
        }}
      />
    </label>
  )
  const select = (label: string, key: keyof JournalOptions, choices: string[][]) => (
    <label>
      {label}{' '}
      <select value={String(options[key] ?? '')} onChange={(e) => set(key, e.target.value)}>
        {choices.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  )
  const row = { display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)' } as const

  return (
    <>
      <h1>Audit Lens</h1>
      <p>
        Envie um CSV de lançamentos para ver sinais de triagem e uma amostra reproduzível. Um sinal
        indica o que olhar primeiro; não prova erro nem fraude. Prefira dados fictícios ou
        anonimizados.
      </p>
      <form onSubmit={submit}>
        <FileDropzone
          label="CSV de lançamentos"
          accept={['.csv']}
          file={file}
          onSelect={(next) => {
            reset()
            setFile(next)
          }}
        />

        <fieldset style={{ ...row, marginTop: 'var(--space-4)' }}>
          <legend>Parâmetros</legend>
          {param('Seed', 'seed', '\\d{1,9}')}
          {param('Tamanho da amostra (0 a 500)', 'sample_size', '500|[1-4]?\\d?\\d')}
          {param('Limite do escore z', 'outlier_threshold', '\\d{1,3}([,.]\\d+)?')}
          {param('Múltiplo de valor redondo', 'round_multiple', '\\d{1,12}([,.]\\d{1,2})?')}
          {param('Concentração (%)', 'concentration', '100|\\d{1,2}([,.]\\d+)?')}
        </fieldset>

        <details open={optionsOpen} onToggle={(e) => setOptionsOpen(e.currentTarget.open)}>
          <summary>Mapeamento de colunas e formato do CSV</summary>
          <p>Digite o nome do cabeçalho exatamente como aparece no arquivo.</p>
          <div style={row}>
            {COLUMNS.map((column) => (
              <label key={column.key}>
                Coluna de {column.label.toLowerCase()}{' '}
                <input
                  maxLength={100}
                  value={options[column.key] ?? ''}
                  aria-invalid={invalidFields.includes(column.field) || undefined}
                  onChange={(e) => set(column.key, e.target.value)}
                />
              </label>
            ))}
          </div>
          <p style={row}>
            {select('Separador', 'delimiter', [
              ['', 'Automático'],
              [';', 'Ponto e vírgula'],
              [',', 'Vírgula'],
              ['|', 'Barra vertical'],
              ['tab', 'Tabulação'],
            ])}
            {select('Números', 'decimal_format', [
              ['', 'Automático'],
              ['br', '1.234,56'],
              ['en', '1,234.56'],
            ])}
            {select('Datas', 'date_format', [
              ['', 'Automático'],
              ['dmy', 'DD/MM/AAAA'],
              ['mdy', 'MM/DD/AAAA'],
              ['iso', 'AAAA-MM-DD'],
            ])}
            {select('Codificação', 'encoding', [
              ['', 'UTF-8'],
              ['cp1252', 'Windows-1252'],
            ])}
          </p>
        </details>

        <p>
          <button type="submit" disabled={!file || status === 'processing'}>
            Analisar
          </button>{' '}
          <button type="button" onClick={clear}>
            Limpar
          </button>
        </p>
      </form>
      <UploadStatus status={status} error={error} onRetry={() => void analyze()} />
      {result && <Result result={result} />}
      {status === 'idle' && (
        <EmptyState title="Nenhum resultado ainda">
          Escolha um arquivo e clique em Analisar.
        </EmptyState>
      )}
    </>
  )
}
