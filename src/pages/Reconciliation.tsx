import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { FileDropzone } from '../components/FileDropzone.tsx'
import { DataTable, SummaryCards } from '../components/Results.tsx'
import { EmptyState, UploadStatus } from '../components/UploadStatus.tsx'
import type { Status } from '../components/UploadStatus.tsx'
import { api, ApiError } from '../lib/apiClient.ts'
import type { ReconciliationOptions } from '../lib/apiClient.ts'
import { downloadCsv } from '../lib/csv.ts'
import type { ReconciliationResponse as Response } from '../types/api.ts'

const KINDS: Record<Response['matches'][number]['kind'], string> = {
  one_to_one: 'Um para um',
  grouped: 'Agrupado',
  partial: 'Parcial',
  amount_divergence: 'Divergência de valor',
  date_divergence: 'Divergência de data',
}

const BASES: Record<Response['matches'][number]['basis'], string> = {
  reference: 'Referência',
  same_day: 'Mesmo dia',
  date_window: 'Janela de datas',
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
] as const

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const money = (value: string) => brl.format(value as `${number}`)
const date = (iso: string) => iso.split('-').reverse().join('/')

/** Soma em centavos inteiros, sem erro de ponto flutuante. */
function total(entries: { amount: string }[]) {
  const cents = entries.reduce((sum, { amount }) => {
    const [whole, fraction = ''] = amount.replace('-', '').split('.')
    const value = BigInt(whole + fraction.padEnd(2, '0').slice(0, 2))
    return sum + (amount.startsWith('-') ? -value : value)
  }, 0n)
  const digits = (cents < 0n ? -cents : cents).toString().padStart(3, '0')
  return money(`${cents < 0n ? '-' : ''}${digits.slice(0, -2)}.${digits.slice(-2)}`)
}

type Entry = { date: string; amount: string }
type Exception = { type: string; where: string; detail: string }

function collect(result: Response) {
  const bank = new Map(result.bank.map((item) => [item.position, item]))
  const ledger = new Map(result.ledger.map((item) => [item.line, item]))
  const describe = (prefix: string, id: number, entry?: Entry) =>
    entry ? `${prefix} ${id}: ${date(entry.date)}, ${money(entry.amount)}` : `${prefix} ${id}`
  const inBank = (id: number) => describe('Extrato', id, bank.get(id))
  const inLedger = (id: number) => describe('CSV linha', id, ledger.get(id))

  const matches = result.matches.map((match) => ({
    kind: KINDS[match.kind] ?? match.kind,
    basis: BASES[match.basis] ?? match.basis,
    bank: match.bank.map(inBank).join(' | '),
    ledger: match.ledger.map(inLedger).join(' | '),
    difference: money(match.difference),
  }))

  const exceptions: Exception[] = [
    ...result.unmatched_bank.map((id) => ({
      type: 'Sem par no CSV',
      where: inBank(id),
      detail: '',
    })),
    ...result.unmatched_ledger.map((id) => ({
      type: 'Sem par no extrato',
      where: inLedger(id),
      detail: '',
    })),
    ...result.ambiguous.map((item) => ({
      type: 'Ambíguo',
      where: item.side === 'bank' ? inBank(item.item) : inLedger(item.item),
      detail: `${item.candidate_count} candidatos: ${item.candidates
        .map((id) => (item.side === 'bank' ? inLedger(id) : inBank(id)))
        .join(' | ')}`,
    })),
    ...result.duplicate_bank.map((group) => ({
      type: 'Possível duplicidade no extrato',
      where: group.map(inBank).join(' | '),
      detail: '',
    })),
    ...result.duplicate_ledger.map((group) => ({
      type: 'Possível duplicidade no CSV',
      where: group.map(inLedger).join(' | '),
      detail: '',
    })),
    ...result.bank_issues.map((issue) => ({
      type: 'Problema no extrato',
      where: `Extrato ${issue.transaction}`,
      detail: ISSUES[issue.code] ?? issue.code,
    })),
    ...result.ledger_issues.map((issue) => ({
      type: 'Problema no CSV',
      where: `CSV linha ${issue.line}`,
      detail: ISSUES[issue.code] ?? issue.code,
    })),
  ]
  return { matches, exceptions }
}

function Result({ result }: { result: Response }) {
  const { matches, exceptions } = collect(result)
  const { summary, interpretation } = result

  function exportCsv() {
    downloadCsv(
      'melofin-conciliacao.csv',
      ['Situação', 'Extrato ou item', 'CSV ou detalhe', 'Diferença'],
      [
        ...matches.map((m) => [`Conciliado: ${m.kind}`, m.bank, m.ledger, m.difference]),
        ...exceptions.map((e) => [e.type, e.where, e.detail, '']),
      ],
    )
  }

  return (
    <div style={{ display: 'grid', gap: 'var(--space-8)', gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <SummaryCards
        items={[
          { label: 'Lançamentos no extrato', value: summary.bank_transactions },
          { label: 'Linhas no CSV', value: summary.ledger_rows },
          { label: 'Total do extrato', value: total(result.bank) },
          { label: 'Total do CSV', value: total(result.ledger) },
          { label: 'Conciliações', value: summary.matches },
          { label: 'Exceções', value: exceptions.length },
        ]}
      />
      <p>
        CSV lido com separador “
        {interpretation.delimiter === '\t' ? 'tabulação' : interpretation.delimiter}”, número em
        formato {interpretation.decimal_format.toUpperCase()}, data{' '}
        {interpretation.date_format.toUpperCase()} e janela de {interpretation.window_days} dias.
      </p>

      <DataTable
        caption="Conciliados (sugestões)"
        empty="Nenhuma conciliação sugerida."
        rows={matches}
        columns={[
          { header: 'Tipo', cell: (m) => m.kind },
          { header: 'Base', cell: (m) => m.basis },
          { header: 'Extrato', cell: (m) => m.bank },
          { header: 'CSV', cell: (m) => m.ledger },
          { header: 'Diferença', cell: (m) => m.difference, numeric: true },
        ]}
      />
      <DataTable
        caption="Exceções"
        empty="Nenhuma exceção encontrada."
        rows={exceptions}
        columns={[
          { header: 'Situação', cell: (e) => e.type },
          { header: 'Item', cell: (e) => e.where },
          { header: 'Detalhe', cell: (e) => e.detail || '—' },
        ]}
      />
      <p>
        <button type="button" onClick={exportCsv}>
          Exportar conciliação (CSV)
        </button>
      </p>

      {result.limitations.length > 0 && (
        <section aria-labelledby="limites">
          <h2 id="limites">Limites desta análise</h2>
          <ul>
            {result.limitations.map((limitation) => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

export function Reconciliation({ onUsed }: { onUsed?: () => void }) {
  const [ofx, setOfx] = useState<File | null>(null)
  const [csv, setCsv] = useState<File | null>(null)
  const [options, setOptions] = useState<ReconciliationOptions>({})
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

  function set<K extends keyof ReconciliationOptions>(key: K, value: string) {
    reset()
    setOptions((current) => ({
      ...current,
      [key]: value === '' ? undefined : (value as ReconciliationOptions[K]),
    }))
  }

  function clear() {
    reset()
    setOfx(null)
    setCsv(null)
    setOptions({})
    setOptionsOpen(false)
  }

  async function reconcile() {
    if (!ofx || !csv) return
    reset()
    const controller = new AbortController()
    pending.current = controller
    setStatus('processing')
    try {
      const response = await api.reconcile(ofx, csv, options, controller.signal)
      if (controller.signal.aborted) return
      setResult(response)
      setStatus('success')
      onUsed?.()
    } catch (failure) {
      if (controller.signal.aborted) return
      let message = 'Ocorreu um erro inesperado.'
      if (failure instanceof ApiError) {
        message = failure.message
        // A API não adivinha colunas nem formatos ambíguos: abre as opções para informar.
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
    void reconcile()
  }

  const select = (label: string, key: keyof ReconciliationOptions, choices: string[][]) => (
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
  const fieldset = { display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)' } as const

  return (
    <>
      <h1>Conciliação OFX + CSV</h1>
      <p>
        Envie o extrato bancário e o CSV do razão, contas a pagar ou a receber. Os arquivos são
        processados temporariamente pela API. Prefira dados fictícios ou anonimizados.
      </p>
      <form onSubmit={submit}>
        <div
          style={{
            display: 'grid',
            gap: 'var(--space-4)',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 18rem), 1fr))',
          }}
        >
          <FileDropzone
            label="Extrato OFX"
            accept={['.ofx', '.qfx']}
            file={ofx}
            onSelect={(next) => {
              reset()
              setOfx(next)
            }}
          />
          <FileDropzone
            label="Arquivo CSV"
            accept={['.csv']}
            file={csv}
            onSelect={(next) => {
              reset()
              setCsv(next)
            }}
          />
        </div>

        <details open={optionsOpen} onToggle={(e) => setOptionsOpen(e.currentTarget.open)}>
          <summary>Opções do CSV (use se a API pedir)</summary>
          <p>Digite o nome do cabeçalho exatamente como aparece no arquivo.</p>
          <div style={fieldset}>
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
          <p style={fieldset}>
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
            {select('Sinal no CSV', 'ledger_sign', [
              ['', 'Igual ao extrato'],
              ['inverted', 'Invertido'],
            ])}
            <label>
              Janela em dias{' '}
              <input
                type="number"
                min={0}
                max={30}
                placeholder="3"
                value={options.window_days ?? ''}
                onChange={(e) => {
                  reset()
                  const days = e.target.value === '' ? undefined : Number(e.target.value)
                  setOptions((current) => ({ ...current, window_days: days }))
                }}
              />
            </label>
          </p>
        </details>

        <p>
          <button type="submit" disabled={!ofx || !csv || status === 'processing'}>
            Conciliar
          </button>{' '}
          <button type="button" disabled={!ofx && !csv} onClick={clear}>
            Limpar
          </button>
        </p>
      </form>
      <UploadStatus status={status} error={error} onRetry={() => void reconcile()} />
      {result && <Result result={result} />}
      {status === 'idle' && (
        <EmptyState title="Nenhum resultado ainda">
          Escolha os dois arquivos e clique em Conciliar.
        </EmptyState>
      )}
    </>
  )
}
