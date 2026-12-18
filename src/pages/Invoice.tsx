import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { BarChart } from '../components/BarChart.tsx'
import { IncomePanel } from '../components/IncomePanel.tsx'
import { FileDropzone } from '../components/FileDropzone.tsx'
import { MoneyInput } from '../components/MoneyInput.tsx'
import { PdfButton } from '../components/PdfButton.tsx'
import { DataTable, SummaryCards } from '../components/Results.tsx'
import type { Sorting } from '../components/Results.tsx'
import { EmptyState, UploadStatus } from '../components/UploadStatus.tsx'
import type { Status } from '../components/UploadStatus.tsx'
import { api, ApiError } from '../lib/apiClient.ts'
import { decimal, money, parseMoney } from '../lib/format.ts'
import type { InvoiceEntry, InvoiceOptions, InvoiceResponse } from '../types/pf.ts'
import styles from './PfTool.module.css'

const MAX_FILES = 5
const MAX_REQUEST_BYTES = 10 * 1024 * 1024
const PAGE_SIZE = 50

const CATEGORIES: Record<string, string> = {
  alimentacao: 'Alimentação',
  moradia: 'Moradia',
  transporte: 'Transporte',
  saude: 'Saúde',
  educacao: 'Educação',
  lazer: 'Lazer',
  assinaturas: 'Assinaturas',
  compras: 'Compras',
  seguros: 'Seguros',
  tarifas: 'Tarifas',
  outros: 'Outros',
}
const KINDS = { purchase: 'Compra', refund: 'Estorno', payment: 'Pagamento' }
const CONFIDENCE = { high: 'alta', medium: 'média', low: 'baixa' }
const ISSUES: Record<string, string> = {
  column_count_mismatch: 'Número de colunas diferente do cabeçalho',
  invalid_date: 'Data inválida',
  invalid_amount: 'Valor inválido',
}
const FLAGS: Record<string, { label: string; test: (entry: InvoiceEntry) => boolean }> = {
  atypical: { label: 'Atípicos', test: (e) => e.atypical },
  duplicate: { label: 'Repetidos', test: (e) => e.duplicate_status !== null },
  installment: { label: 'Parcelados', test: (e) => e.installment_total !== null },
}

// A API cita o nome do campo; aqui vai o rótulo que a pessoa vê.
const MESSAGES: Record<string, string> = {
  statement_date_required:
    'Há datas sem ano. Informe a data de fechamento da fatura, ao lado do arquivo.',
  purchase_sign_required:
    'Não deu para saber o sinal das compras. Informe em "Nas compras, o valor é".',
}

const category = (id: string) => CATEGORIES[id] ?? id
const date = (iso: string) => iso.split('-').reverse().join('/')
const month = (value: string) => value.split('-').reverse().join('/')
/** Para busca: sem acentos e em minúsculas. */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const SORTS: Record<string, (a: InvoiceEntry, b: InvoiceEntry) => number> = {
  date: (a, b) => a.date.localeCompare(b.date),
  description: (a, b) => a.description.localeCompare(b.description, 'pt-BR'),
  category: (a, b) => category(a.category).localeCompare(category(b.category), 'pt-BR'),
  amount: (a, b) => Number(a.amount) - Number(b.amount),
}
const SORT_LABELS: Record<string, string> = {
  date: 'Data',
  description: 'Descrição',
  category: 'Categoria',
  amount: 'Valor',
}

function notes(entry: InvoiceEntry) {
  return [
    entry.installment_total && `parc. ${entry.installment_number}/${entry.installment_total}`,
    entry.duplicate_status === 'confirmed' && 'repetido (fora das somas)',
    entry.duplicate_status === 'possible' && 'possível repetição',
    entry.atypical && 'atípico',
    entry.kind !== 'purchase' && KINDS[entry.kind].toLowerCase(),
  ]
    .filter(Boolean)
    .join(', ')
}

function Entries({ entries }: { entries: InvoiceEntry[] }) {
  const [filters, setFilters] = useState({ search: '', category: '', month: '', kind: '', flag: '' })
  const [sorting, setSorting] = useState<Sorting>({ key: 'date', descending: false })
  const [page, setPage] = useState(0)

  function set(key: keyof typeof filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }))
    setPage(0)
  }

  function sort(key: string) {
    setSorting((current) => ({
      key,
      descending: current.key === key ? !current.descending : key === 'amount',
    }))
    setPage(0)
  }

  const search = plain(filters.search.trim())
  const found = entries
    .filter(
      (e) =>
        (!search || plain(`${e.description} ${e.merchant}`).includes(search)) &&
        (!filters.category || e.category === filters.category) &&
        (!filters.month || e.date.startsWith(filters.month)) &&
        (!filters.kind || e.kind === filters.kind) &&
        (!filters.flag || FLAGS[filters.flag].test(e)),
    )
    .sort((a, b) => (sorting.descending ? -1 : 1) * SORTS[sorting.key](a, b) || a.id - b.id)
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)
  const visible = found.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  const select = (label: string, key: keyof typeof filters, choices: [string, string][]) => (
    <label>
      {label}
      <select value={filters[key]} onChange={(e) => set(key, e.target.value)}>
        <option value="">Todos</option>
        {choices.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  )
  const unique = (values: string[]) => [...new Set(values)].sort()

  return (
    <section aria-labelledby="lancamentos">
      <h2 id="lancamentos">Lançamentos</h2>
      <fieldset>
        <legend>Filtrar e ordenar</legend>
        <label>
          Buscar na descrição
          <input type="search" value={filters.search} onChange={(e) => set('search', e.target.value)} />
        </label>
        {select(
          'Categoria',
          'category',
          unique(entries.map((e) => e.category)).map((id) => [id, category(id)]),
        )}
        {select(
          'Mês',
          'month',
          unique(entries.map((e) => e.date.slice(0, 7))).map((value) => [value, month(value)]),
        )}
        {select('Tipo', 'kind', Object.entries(KINDS))}
        {select(
          'Marcação',
          'flag',
          Object.entries(FLAGS).map(([value, flag]) => [value, flag.label]),
        )}
        <label>
          Ordenar por
          <select value={sorting.key} onChange={(e) => sort(e.target.value)}>
            {Object.entries(SORT_LABELS).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => setSorting((s) => ({ ...s, descending: !s.descending }))}
        >
          {sorting.descending ? 'Decrescente' : 'Crescente'}
        </button>
      </fieldset>
      <p role="status">
        {found.length} de {entries.length} lançamento(s).
      </p>
      <DataTable
        caption="Lista de lançamentos"
        empty="Nenhum lançamento com esses filtros."
        rows={visible}
        sorting={sorting}
        onSort={sort}
        columns={[
          { header: 'Data', sort: 'date', cell: (e) => date(e.date) },
          { header: 'Descrição', sort: 'description', cell: (e) => e.description },
          {
            header: 'Categoria',
            sort: 'category',
            cell: (e) =>
              e.kind === 'payment'
                ? '—'
                : `${category(e.category)} (${CONFIDENCE[e.category_confidence]})`,
          },
          { header: 'Valor', sort: 'amount', cell: (e) => money(e.amount), numeric: true },
          { header: 'Observações', cell: (e) => notes(e) || '—' },
        ]}
      />
      {pages > 1 && (
        <p className={styles.row}>
          <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>
            Anteriores
          </button>
          <span>
            Página {current + 1} de {pages}
          </span>
          <button type="button" disabled={current === pages - 1} onClick={() => setPage(current + 1)}>
            Próximas
          </button>
        </p>
      )}
    </section>
  )
}

type Sent = { files: File[]; options: InvoiceOptions }

function Result({ result, sent }: { result: InvoiceResponse; sent: Sent }) {
  const { summary } = result
  const repeated = result.files.filter((file) => file.status === 'duplicate_file').length

  return (
    <div className={styles.result}>
      <p>
        Lançamentos de {date(summary.period_start)} a {date(summary.period_end)}.
        {repeated > 0 && ` ${repeated} arquivo(s) idêntico(s) a outro foram ignorados.`}
      </p>
      <SummaryCards
        items={[
          { label: 'Gasto líquido', value: money(summary.net_spending) },
          { label: 'Compras', value: money(summary.purchases) },
          { label: 'Estornos', value: money(summary.refunds) },
          { label: 'Pagamentos', value: money(summary.payments) },
          { label: 'Parcelas a vencer (estimativa)', value: money(summary.future_installments) },
        ]}
      />
      {summary.declared_total !== null && summary.difference_to_declared !== null && (
        <p>
          Total informado: {money(summary.declared_total)}. Diferença do gasto líquido:{' '}
          <strong>{money(summary.difference_to_declared)}</strong>.
        </p>
      )}
      {result.income_analysis && <IncomePanel data={result.income_analysis} name={category} />}
      <BarChart
        label="Gastos por categoria"
        bars={result.by_category.map((s) => ({
          label: category(s.name),
          value: Number(s.total),
          text: `${money(s.total)} · ${decimal(s.percent)}%`,
        }))}
      />
      <BarChart
        label="Evolução por mês"
        bars={result.by_month.map((s) => ({
          label: month(s.name),
          value: Number(s.total),
          text: money(s.total),
        }))}
      />
      <BarChart
        label={`Maiores estabelecimentos (${decimal(result.top_merchants_percent)}% do gasto)`}
        bars={result.top_merchants.map((s) => ({
          label: s.name,
          value: Number(s.total),
          text: money(s.total),
        }))}
      />
      {result.budget.length > 0 && (
        <DataTable
          caption="Orçamento"
          rows={result.budget}
          columns={[
            { header: 'Mês', cell: (b) => month(b.month) },
            { header: 'Gasto', cell: (b) => money(b.spent), numeric: true },
            { header: 'Orçamento', cell: (b) => money(b.budget), numeric: true },
            { header: 'Uso', cell: (b) => `${decimal(b.used_percent)}%`, numeric: true },
            { header: 'Situação', cell: (b) => (b.exceeded ? 'Acima' : 'Dentro') },
          ]}
        />
      )}
      <DataTable
        caption="Possíveis cobranças recorrentes"
        empty="Nenhuma recorrência identificada. É preciso ver a cobrança em mais de um mês."
        rows={result.recurring}
        columns={[
          { header: 'Estabelecimento', cell: (r) => r.merchant },
          { header: 'Meses', cell: (r) => r.months.map(month).join(', ') },
          { header: 'Valor típico', cell: (r) => money(r.typical_amount), numeric: true },
          { header: 'Confiança', cell: (r) => CONFIDENCE[r.confidence] },
        ]}
      />
      <div>
        <div className={styles.row}>
          <PdfButton
            load={(signal) => api.invoicePdf(sent.files, sent.options, signal)}
            filename="melofin-fatura.pdf"
          />
          <PdfButton
            load={(signal) => api.invoiceExcel(sent.files, sent.options, signal)}
            filename="melofin-fatura.xlsx"
            label="Baixar Planilha Excel (.xlsx)"
            busyLabel="Gerando planilha…"
          />
        </div>
        <p>
          O relatório e a planilha trazem todos os lançamentos, sem os filtros da tela.
        </p>
      </div>
      <Entries entries={result.entries} />
      {result.issues.length > 0 && (
        <DataTable
          caption="Linhas não reconhecidas"
          rows={result.issues.slice(0, 100)}
          columns={[
            { header: 'Arquivo', cell: (i) => sent.files[i.file]?.name ?? i.file + 1 },
            { header: 'Linha', cell: (i) => i.position },
            { header: 'Problema', cell: (i) => ISSUES[i.code] ?? i.code },
          ]}
        />
      )}
      <section aria-labelledby="limites">
        <h2 id="limites">Limites desta análise</h2>
        <ul>
          {result.limitations.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
        <p>Versão das regras: {result.rules_version}.</p>
      </section>
    </div>
  )
}

const EMPTY = {
  monthly_budget: '',
  declared_total: '',
  monthly_income: '',
  statement_date: '',
  purchase_sign: '',
  date_column: '',
  amount_column: '',
  description_column: '',
  delimiter: '',
  decimal_format: '',
  date_format: '',
  encoding: '',
}
type Form = typeof EMPTY

/** Só os campos preenchidos vão para a API; devolve a mensagem se um valor for inválido. */
function build(form: Form): InvoiceOptions | string {
  const options: InvoiceOptions = {}
  for (const [key, value] of Object.entries(form)) {
    if (value.trim()) options[key as keyof Form] = value.trim()
  }
  for (const [key, label] of [
    ['monthly_budget', 'O orçamento mensal'],
    ['declared_total', 'O total da fatura'],
    ['monthly_income', 'A renda mensal'],
  ] as const) {
    if (!options[key]) continue
    const value = parseMoney(options[key])
    if (value === null || Number(value) <= 0) return `${label} não é um valor válido.`
    options[key] = value
  }
  return options
}

export function Invoice({ onUsed }: { onUsed?: () => void }) {
  const [files, setFiles] = useState<File[]>([])
  const [form, setForm] = useState<Form>(EMPTY)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const [done, setDone] = useState<{ result: InvoiceResponse; sent: Sent } | null>(null)
  const pending = useRef<AbortController | null>(null)

  const tooLarge = files.reduce((sum, file) => sum + file.size, 0) >= MAX_REQUEST_BYTES
  const ready = files.length > 0 && !tooLarge

  useEffect(() => () => pending.current?.abort(), [])

  // Qualquer mudança invalida o resultado: tela e PDF sempre batem com o envio.
  function reset() {
    pending.current?.abort()
    setDone(null)
    setError('')
    setStatus('idle')
  }

  async function analyze() {
    if (!ready) return
    reset()
    const options = build(form)
    if (typeof options === 'string') {
      setError(options)
      setStatus('error')
      return
    }
    const controller = new AbortController()
    pending.current = controller
    setStatus('processing')
    try {
      const sent = { files, options }
      const result = await api.invoice(files, options, controller.signal)
      if (controller.signal.aborted) return
      setDone({ result, sent })
      setStatus('success')
      onUsed?.()
    } catch (failure) {
      if (controller.signal.aborted) return
      if (failure instanceof ApiError && failure.status === 422) setOptionsOpen(true)
      setError(
        failure instanceof ApiError
          ? (MESSAGES[failure.code ?? ''] ?? failure.message)
          : 'Ocorreu um erro inesperado.',
      )
      setStatus('error')
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void analyze()
  }

  const bind = (key: keyof Form) => ({
    value: form[key],
    onChange: (event: { target: { value: string } }) => {
      reset()
      setForm((current) => ({ ...current, [key]: event.target.value }))
    },
  })
  const amount = (label: string, key: keyof Form, placeholder: string) => (
    <label>
      {label}
      <MoneyInput
        placeholder={placeholder}
        value={form[key]}
        onChange={(value) => {
          reset()
          setForm((current) => ({ ...current, [key]: value }))
        }}
      />
    </label>
  )
  const select = (label: string, key: keyof Form, choices: string[][]) => (
    <label>
      {label}
      <select {...bind(key)}>
        {choices.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <>
      <h1>Raio-X da fatura</h1>
      <p>
        Envie faturas em CSV, OFX ou PDF com texto. A fatura tem dados pessoais: use de preferência
        arquivos fictícios ou anonimizados. Nada é gravado.
      </p>
      <form onSubmit={submit} noValidate>
        <div className={styles.upload}>
        {files.length < MAX_FILES && (
          // A chave recria o campo depois de cada arquivo, para aceitar o próximo.
          <FileDropzone
            key={files.length}
            label={files.length ? 'Adicionar outro arquivo' : 'Fatura'}
            accept={['.csv', '.ofx', '.qfx', '.pdf']}
            file={null}
            onSelect={(file) => {
              if (!file) return
              reset()
              setFiles((list) => [...list, file])
            }}
          />
        )}
          <label>
            Data de fechamento ou vencimento da fatura
            <input type="date" aria-describedby="data-fatura" {...bind('statement_date')} />
            <small id="data-fatura">Necessária em PDF cujas datas vêm sem o ano.</small>
          </label>
        </div>
        {files.length > 0 && (
          <ul>
            {files.map((file, index) => (
              <li key={`${index}-${file.name}`}>
                {file.name}{' '}
                <button
                  type="button"
                  aria-label={`Remover ${file.name}`}
                  onClick={() => {
                    reset()
                    setFiles((list) => list.filter((_, position) => position !== index))
                  }}
                >
                  Remover
                </button>
              </li>
            ))}
          </ul>
        )}
        {tooLarge && <p role="alert">Juntos, os arquivos passam do limite de 10 MB.</p>}

        <fieldset>
          <legend>Opcional</legend>
          {amount('Quanto você ganha por mês? (Opcional)', 'monthly_income', '5.000,00')}
          {amount('Orçamento mensal (R$)', 'monthly_budget', '3.000,00')}
          {amount('Total da fatura (R$)', 'declared_total', '3.000,00')}
        </fieldset>

        <details open={optionsOpen} onToggle={(e) => setOptionsOpen(e.currentTarget.open)}>
          <summary>Opções de leitura do arquivo</summary>
          <p>Use se a análise pedir. Os nomes de coluna são os cabeçalhos do CSV.</p>
          <div>
            {select('Nas compras, o valor é', 'purchase_sign', [
              ['', 'Automático'],
              ['positive', 'Positivo'],
              ['negative', 'Negativo'],
            ])}
            <label>
              Coluna de data
              <input maxLength={100} {...bind('date_column')} />
            </label>
            <label>
              Coluna de valor
              <input maxLength={100} {...bind('amount_column')} />
            </label>
            <label>
              Coluna de descrição
              <input maxLength={100} {...bind('description_column')} />
            </label>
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
          </div>
        </details>

        <p>
          <button type="submit" disabled={!ready || status === 'processing'}>
            Analisar
          </button>{' '}
          <button
            type="button"
            onClick={() => {
              reset()
              setFiles([])
              setForm(EMPTY)
              setOptionsOpen(false)
            }}
          >
            Limpar
          </button>
        </p>
      </form>
      <UploadStatus status={status} error={error} onRetry={() => void analyze()} />
      {done && <Result result={done.result} sent={done.sent} />}
      {status === 'idle' && (
        <EmptyState title="Nenhum resultado ainda">
          Escolha um ou mais arquivos e clique em Analisar.
        </EmptyState>
      )}
    </>
  )
}
