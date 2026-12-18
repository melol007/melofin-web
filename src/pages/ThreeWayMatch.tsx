import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { FileDropzone } from '../components/FileDropzone.tsx'
import { DataTable, SummaryCards } from '../components/Results.tsx'
import { EmptyState, UploadStatus } from '../components/UploadStatus.tsx'
import type { Status } from '../components/UploadStatus.tsx'
import { api, ApiError } from '../lib/apiClient.ts'
import type { ThreeWayOptions } from '../lib/apiClient.ts'
import { downloadCsv } from '../lib/csv.ts'
import type { CheckStatus, Settlement, ThreeWayResponse as Response } from '../types/api.ts'

const MAX_REQUEST_BYTES = 10 * 1024 * 1024

const CHECKS: Record<CheckStatus, string> = {
  ok: 'Confere',
  divergent: 'Divergente',
  unverified: 'Não verificado',
  not_found: 'Não encontrado',
  not_checked: 'Não conferido',
}

const SETTLEMENTS: Record<Settlement, string> = {
  paid: 'Pago',
  paid_off_date: 'Pago fora da data',
  partial: 'Parcial',
  amount_divergence: 'Valor divergente',
  ambiguous: 'Ambíguo',
  not_found: 'Não encontrado',
  not_checked: 'Não conferido',
}

const NOTICES: Record<string, string> = {
  homologation_environment: 'Nota de homologação: sem valor fiscal, não comprova o título',
  not_a_purchase: 'Nota de ajuste, devolução ou crédito/débito: não tratada como compra',
}

// Rótulo curto para a tabela; o texto completo fica nas exceções.
const SHORT_NOTICES: Record<string, string> = {
  homologation_environment: 'Homologação',
  not_a_purchase: 'Não é compra',
}

const ISSUES: Record<string, string> = {
  column_count_mismatch: 'Número de colunas diferente do cabeçalho',
  invalid_date: 'Data inválida',
  invalid_amount: 'Valor inválido',
}

const COLUMNS = [
  { key: 'date_column', field: 'date', label: 'Data' },
  { key: 'amount_column', field: 'amount', label: 'Valor' },
  { key: 'document_column', field: 'document', label: 'Documento' },
  { key: 'counterparty_column', field: 'counterparty', label: 'Fornecedor' },
  { key: 'due_date_column', field: 'due_date', label: 'Vencimento' },
  { key: 'tax_id_column', field: 'tax_id', label: 'CNPJ' },
  { key: 'description_column', field: 'description', label: 'Descrição' },
] as const

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const money = (value: string | null) => (value === null ? '—' : brl.format(value as `${number}`))
const date = (iso: string | null) => (iso === null ? '—' : iso.split('-').reverse().join('/'))
const list = (values: number[]) => values.join(', ') || '—'

function collect(result: Response) {
  const source = new Map(result.documents.map((doc) => [doc.index, doc]))
  const name = (index: number) => {
    const number = source.get(index)?.number
    return number ? `NF ${number}` : `Arquivo ${index + 1}`
  }

  const invoices = result.invoices.map((item) => ({
    name: name(item.index),
    total: money(source.get(item.index)?.total ?? null),
    lines: list(item.payable_lines),
    supplier: CHECKS[item.supplier] ?? item.supplier,
    document: CHECKS[item.document] ?? item.document,
    amount:
      (CHECKS[item.amount] ?? item.amount) +
      (item.amount === 'divergent' ? ` (${money(item.amount_difference)})` : ''),
    due: CHECKS[item.due_date] ?? item.due_date,
    settlement:
      item.duplicate_of === null
        ? (SETTLEMENTS[item.settlement] ?? item.settlement)
        : `Duplicada de ${name(item.duplicate_of)}`,
    payments: list(item.payments),
    notices: (item.notices ?? []).map((code) => SHORT_NOTICES[code] ?? code).join(', '),
  }))

  const payables = result.payables.map((item) => ({
    ...item,
    status: SETTLEMENTS[item.settlement] ?? item.settlement,
    note: result.credit_lines?.includes(item.line) ? 'Estorno' : '',
  }))

  const exceptions = [
    ...result.documents
      .filter((doc) => doc.error_code)
      .map((doc) => ['XML rejeitado', name(doc.index), doc.error_code ?? '']),
    ...result.documents
      .filter((doc) => doc.parse_issues > 0)
      .map((doc) => [
        'Problemas de leitura no XML',
        name(doc.index),
        `${doc.parse_issues} campo(s)`,
      ]),
    ...result.invoices.flatMap((item) =>
      (item.notices ?? []).map((code) => [
        'Aviso sobre a nota',
        name(item.index),
        NOTICES[code] ?? code,
      ]),
    ),
    ...result.payables_without_invoice.map((line) => ['Título sem nota', `CSV linha ${line}`, '']),
    ...result.ambiguous_payables.map((line) => [
      'Título com mais de uma nota possível',
      `CSV linha ${line}`,
      '',
    ]),
    ...result.duplicate_payables.map((group) => [
      'Possível título duplicado',
      `CSV linhas ${group.join(', ')}`,
      '',
    ]),
    ...result.unmatched_payments.map((p) => [
      'Pagamento sem título ou nota',
      `Extrato ${p.position}`,
      `${date(p.date)}, ${money(p.amount)}`,
    ]),
    ...result.row_issues.map((issue) => [
      `Problema no ${issue.source.toUpperCase()}`,
      `${issue.source === 'csv' ? 'Linha' : 'Lançamento'} ${issue.position}`,
      ISSUES[issue.code] ?? issue.code,
    ]),
  ].map(([type, where, detail]) => ({ type, where, detail }))

  return { invoices, payables, exceptions }
}

function Result({ result }: { result: Response }) {
  const { invoices, payables, exceptions } = collect(result)
  const has = (source: string) => result.sources.includes(source)

  function exportCsv() {
    downloadCsv(
      'melofin-three-way-match.csv',
      ['Seção', 'Item', 'Situação', 'Detalhe'],
      [
        ...invoices.map((i) => [
          'Nota',
          i.name,
          i.settlement,
          `Total ${i.total}; fornecedor ${i.supplier}; documento ${i.document}; valor ${i.amount}; ` +
            `vencimento ${i.due}; linhas ${i.lines}; pagamentos ${i.payments}` +
            (i.notices && `; ${i.notices}`),
        ]),
        ...payables.map((p) => [
          'Título',
          `CSV linha ${p.line}`,
          p.status,
          `${date(p.date)}; vencimento ${date(p.due_date)}; ${money(p.amount)}` +
            (p.note && `; ${p.note}`),
        ]),
        ...exceptions.map((e) => ['Exceção', e.where, e.type, e.detail]),
        ...result.limitations.map((text) => ['Limitação', text, '', '']),
        ['Versão dos critérios', result.rules_version, '', ''],
      ],
    )
  }

  return (
    <div style={{ display: 'grid', gap: 'var(--space-8)', gridTemplateColumns: 'minmax(0, 1fr)' }}>
      {result.incomplete && (
        <p>
          <strong>Resultado incompleto:</strong> parte dos dados enviados não pôde ser lida. Veja as
          exceções.
        </p>
      )}
      <SummaryCards
        items={[
          { label: 'Notas', value: result.invoices.length },
          { label: 'Títulos', value: result.payables.length },
          { label: 'Exceções', value: exceptions.length },
        ]}
      />

      {has('xml') && (
        <DataTable
          caption="Notas"
          rows={invoices}
          columns={[
            { header: 'Nota', cell: (i) => i.name },
            { header: 'Total', cell: (i) => i.total, numeric: true },
            { header: 'Linhas do CSV', cell: (i) => i.lines },
            { header: 'Fornecedor', cell: (i) => i.supplier },
            { header: 'Documento', cell: (i) => i.document },
            { header: 'Valor', cell: (i) => i.amount },
            { header: 'Vencimento', cell: (i) => i.due },
            { header: 'Pagamento', cell: (i) => i.settlement },
            { header: 'Avisos', cell: (i) => i.notices || '—' },
          ]}
        />
      )}
      {has('csv') && (
        <DataTable
          caption="Títulos a pagar"
          rows={payables}
          columns={[
            { header: 'Linha', cell: (p) => p.line },
            { header: 'Data', cell: (p) => date(p.date) },
            { header: 'Vencimento', cell: (p) => date(p.due_date) },
            { header: 'Valor', cell: (p) => money(p.amount), numeric: true },
            { header: 'Pagamento', cell: (p) => p.status },
            { header: 'Extrato', cell: (p) => list(p.payments) },
            { header: 'Observação', cell: (p) => p.note || '—' },
          ]}
        />
      )}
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
          Exportar resultado (CSV)
        </button>
      </p>
      <section aria-labelledby="limites">
        <h2 id="limites">Limites desta análise</h2>
        <ul>
          {result.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
        <p>
          Critérios da análise: {result.rules_version} · conciliação{' '}
          {result.matching_rules_version}.
        </p>
      </section>
    </div>
  )
}

export function ThreeWayMatch({ onUsed }: { onUsed?: () => void }) {
  const [xml, setXml] = useState<File | null>(null)
  const [csv, setCsv] = useState<File | null>(null)
  const [ofx, setOfx] = useState<File | null>(null)
  const [options, setOptions] = useState<ThreeWayOptions>({})
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [invalidFields, setInvalidFields] = useState<string[]>([])
  const [status, setStatus] = useState<Status>('idle')
  const [result, setResult] = useState<Response | null>(null)
  const [error, setError] = useState('')
  const pending = useRef<AbortController | null>(null)

  const files = [xml, csv, ofx].filter((file) => file !== null)
  const tooLarge = files.reduce((sum, file) => sum + file.size, 0) >= MAX_REQUEST_BYTES
  const ready = files.length >= 2 && !tooLarge

  useEffect(() => () => pending.current?.abort(), [])

  function reset() {
    pending.current?.abort()
    setResult(null)
    setError('')
    setInvalidFields([])
    setStatus('idle')
  }

  const pick = (setter: (file: File | null) => void) => (file: File | null) => {
    reset()
    setter(file)
  }

  function set(key: keyof ThreeWayOptions, value: string) {
    reset()
    setOptions((current) => ({ ...current, [key]: value || undefined }))
  }

  function clear() {
    reset()
    setXml(null)
    setCsv(null)
    setOfx(null)
    setOptions({})
    setOptionsOpen(false)
  }

  async function match() {
    if (!ready) return
    reset()
    const controller = new AbortController()
    pending.current = controller
    setStatus('processing')
    try {
      const response = await api.threeWayMatch(
        { xml: xml ?? undefined, csv: csv ?? undefined, ofx: ofx ?? undefined },
        options,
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
    void match()
  }

  const select = (label: string, key: keyof ThreeWayOptions, choices: string[][]) => (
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
      <h1>AP Three-Way Match</h1>
      <p>
        Envie ao menos duas fontes: XML de compra, contas a pagar em CSV e extrato OFX. Nada é pago
        nem baixado. Prefira dados fictícios ou anonimizados.
      </p>
      <form onSubmit={submit}>
        <div
          style={{
            display: 'grid',
            gap: 'var(--space-4)',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 16rem), 1fr))',
          }}
        >
          <FileDropzone
            label="XML de compra"
            accept={['.xml', '.zip']}
            file={xml}
            onSelect={pick(setXml)}
          />
          <FileDropzone
            label="Contas a pagar"
            accept={['.csv']}
            file={csv}
            onSelect={pick(setCsv)}
          />
          <FileDropzone
            label="Extrato OFX"
            accept={['.ofx', '.qfx']}
            file={ofx}
            onSelect={pick(setOfx)}
          />
        </div>
        {tooLarge && <p role="alert">Juntos, os arquivos passam do limite de 10 MB.</p>}

        <details open={optionsOpen} onToggle={(e) => setOptionsOpen(e.currentTarget.open)}>
          <summary>Mapeamento de colunas e formato do CSV</summary>
          <p>Digite o nome do cabeçalho exatamente como aparece no arquivo.</p>
          <div style={row}>
            {COLUMNS.map((column) => (
              <label key={column.key}>
                Coluna de {column.label}{' '}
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
          <button type="submit" disabled={!ready || status === 'processing'}>
            Cruzar arquivos
          </button>{' '}
          <button type="button" disabled={files.length === 0} onClick={clear}>
            Limpar
          </button>
        </p>
      </form>
      <UploadStatus status={status} error={error} onRetry={() => void match()} />
      {result && <Result result={result} />}
      {status === 'idle' && (
        <EmptyState title="Nenhum resultado ainda">
          Escolha ao menos dois arquivos e clique em Cruzar arquivos.
        </EmptyState>
      )}
    </>
  )
}
