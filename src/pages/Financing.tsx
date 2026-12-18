import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { LineChart } from '../components/LineChart.tsx'
import { DataTable, SummaryCards } from '../components/Results.tsx'
import { EmptyState, UploadStatus } from '../components/UploadStatus.tsx'
import type { Status } from '../components/UploadStatus.tsx'
import { api, ApiError } from '../lib/apiClient.ts'
import { saveFile } from '../lib/download.ts'
import { decimal, money, parseMoney, parseRate } from '../lib/format.ts'
import type { AmortizationSystem, FinancingRequest, FinancingResponse } from '../types/pf.ts'
import styles from './Financing.module.css'

const MAX_TERM = 420
const PAGE_SIZE = 24
const SYSTEMS: Record<AmortizationSystem, { name: string; color: string; dashed?: boolean }> = {
  sac: { name: 'SAC', color: '#008a6e' },
  price: { name: 'Price', color: '#c2410c', dashed: true },
}

const EMPTY = {
  asset_value: '',
  down_payment: '',
  rate_percent: '',
  rate_period: 'annual',
  annual_rate_type: 'effective',
  term_months: '',
  system: 'both',
  extra_strategy: 'reduce_term',
  monthly_income: '',
}

type Form = typeof EMPTY
type Extra = { id: number; month: string; amount: string }

/** Valida o que foi digitado e monta o corpo da API; devolve a mensagem se algo faltar. */
function build(form: Form, extras: Extra[]): FinancingRequest | string {
  const asset = parseMoney(form.asset_value)
  if (asset === null) return 'Informe o valor do bem, como 300.000,00.'
  const down = form.down_payment.trim() ? parseMoney(form.down_payment) : '0'
  if (down === null) return 'A entrada não é um valor válido.'
  const rate = parseRate(form.rate_percent)
  if (rate === null) return 'Informe a taxa de juros em %, como 10,5.'
  const term = Number(form.term_months)
  if (!Number.isInteger(term) || term < 1 || term > MAX_TERM) {
    return `O prazo deve ser um número de meses entre 1 e ${MAX_TERM}.`
  }
  const income = form.monthly_income.trim() ? parseMoney(form.monthly_income) : undefined
  if (income === null) return 'A renda não é um valor válido.'

  const filled = extras.filter((extra) => extra.month || extra.amount)
  const parsed = filled.map((extra) => ({
    month: Number(extra.month),
    amount: parseMoney(extra.amount) ?? '',
  }))
  if (parsed.some((e) => !Number.isInteger(e.month) || e.month < 1 || e.month > term || !e.amount)) {
    return 'Cada amortização extra precisa de um mês dentro do prazo e de um valor.'
  }

  return {
    asset_value: asset,
    down_payment: down,
    rate_percent: rate,
    rate_period: form.rate_period as FinancingRequest['rate_period'],
    ...(form.rate_period === 'annual' && {
      annual_rate_type: form.annual_rate_type as FinancingRequest['annual_rate_type'],
    }),
    term_months: term,
    system: form.system as FinancingRequest['system'],
    ...(parsed.length > 0 && {
      extra_amortizations: parsed,
      extra_strategy: form.extra_strategy as FinancingRequest['extra_strategy'],
    }),
    ...(income !== undefined && { monthly_income: income }),
  }
}

function Schedule({ result }: { result: FinancingResponse }) {
  const [system, setSystem] = useState(result.results[0].system)
  const [page, setPage] = useState(0)
  const rows = (result.results.find((r) => r.system === system) ?? result.results[0]).schedule
  const pages = Math.ceil(rows.length / PAGE_SIZE)
  const current = Math.min(page, pages - 1)
  const visible = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  return (
    <section aria-labelledby="parcelas">
      <h2 id="parcelas">Parcelas</h2>
      {result.results.length > 1 && (
        <p className={styles.row} role="group" aria-label="Sistema das parcelas">
          {result.results.map((r) => (
            <button
              key={r.system}
              type="button"
              aria-pressed={r.system === system}
              className={r.system === system ? styles.pressed : undefined}
              onClick={() => {
                setSystem(r.system)
                setPage(0)
              }}
            >
              {SYSTEMS[r.system].name}
            </button>
          ))}
        </p>
      )}
      <DataTable
        caption={`${SYSTEMS[system].name}: meses ${visible[0].month} a ${visible.at(-1)!.month}`}
        rows={visible}
        columns={[
          { header: 'Mês', cell: (r) => r.month },
          { header: 'Parcela', cell: (r) => money(r.payment), numeric: true },
          { header: 'Juros', cell: (r) => money(r.interest), numeric: true },
          { header: 'Amortização', cell: (r) => money(r.amortization), numeric: true },
          { header: 'Extra', cell: (r) => money(r.extra_amortization), numeric: true },
          { header: 'Saldo', cell: (r) => money(r.balance), numeric: true },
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

function Result({ result, request }: { result: FinancingResponse; request: FinancingRequest }) {
  const [pdf, setPdf] = useState<'idle' | 'loading'>('idle')
  const [pdfError, setPdfError] = useState('')
  const pending = useRef<AbortController | null>(null)

  useEffect(() => () => pending.current?.abort(), [])

  async function download() {
    const controller = new AbortController()
    pending.current = controller
    setPdf('loading')
    setPdfError('')
    try {
      // A API recalcula a partir da mesma entrada; nada do que está na tela é enviado.
      const file = await api.financingPdf(request, controller.signal)
      if (controller.signal.aborted) return
      saveFile(file, 'melofin-financiamento.pdf')
    } catch (failure) {
      if (controller.signal.aborted) return
      setPdfError(failure instanceof ApiError ? failure.message : 'Não foi possível gerar o PDF.')
    }
    setPdf('idle')
  }

  const series = result.results.map((r) => ({
    ...SYSTEMS[r.system],
    values: [Number(result.financed_amount), ...r.schedule.map((row) => Number(row.balance))],
  }))

  return (
    <div className={styles.result}>
      <SummaryCards
        items={[
          { label: 'Valor financiado', value: money(result.financed_amount) },
          { label: 'Taxa mensal usada', value: `${decimal(result.monthly_rate_percent)}%` },
          { label: 'Prazo', value: `${result.term_months} meses` },
        ]}
      />
      <DataTable
        caption="Comparação"
        rows={result.results}
        columns={[
          { header: 'Sistema', cell: (r) => SYSTEMS[r.system].name },
          { header: 'Meses', cell: (r) => r.summary.months, numeric: true },
          { header: '1ª parcela', cell: (r) => money(r.summary.first_payment), numeric: true },
          { header: 'Última', cell: (r) => money(r.summary.last_payment), numeric: true },
          { header: 'Juros totais', cell: (r) => money(r.summary.total_interest), numeric: true },
          { header: 'Custo total', cell: (r) => money(r.summary.total_cost), numeric: true },
        ]}
      />
      {result.results.map((r) => (
        <div key={r.system}>
          {r.income_commitment && (
            <p>
              <strong>{SYSTEMS[r.system].name}:</strong> a primeira parcela compromete{' '}
              {decimal(r.income_commitment.first_payment_percent)}% da renda, e a maior,{' '}
              {decimal(r.income_commitment.highest_payment_percent)}%. {r.income_commitment.note}
            </p>
          )}
          {r.extra_effect && (
            <p>
              <strong>{SYSTEMS[r.system].name}:</strong> as amortizações extras economizam{' '}
              {money(r.extra_effect.interest_saved)} em juros e {r.extra_effect.months_saved}{' '}
              mês(es).
            </p>
          )}
        </div>
      ))}
      <LineChart label="Saldo devedor" series={series} format={money} />
      <div>
        <button type="button" onClick={() => void download()} disabled={pdf === 'loading'}>
          {pdf === 'loading' ? 'Gerando PDF…' : 'Baixar relatório em PDF'}
        </button>
        {pdfError && <p role="alert">{pdfError}</p>}
      </div>
      <Schedule result={result} />
      <section aria-labelledby="limites">
        <h2 id="limites">Como foi calculado e limites</h2>
        <ul>
          {[...result.assumptions, ...result.limitations].map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
        <p>Versão das fórmulas: {result.rules_version}.</p>
      </section>
    </div>
  )
}

export function Financing({ onUsed }: { onUsed?: () => void }) {
  const [form, setForm] = useState<Form>(EMPTY)
  const [extras, setExtras] = useState<Extra[]>([])
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const [done, setDone] = useState<{ result: FinancingResponse; request: FinancingRequest } | null>(
    null,
  )
  const pending = useRef<AbortController | null>(null)
  const nextId = useRef(0)

  useEffect(() => () => pending.current?.abort(), [])

  // Qualquer mudança invalida o resultado: tela e PDF sempre batem com o formulário.
  function reset() {
    pending.current?.abort()
    setDone(null)
    setError('')
    setStatus('idle')
  }

  const set = (key: keyof Form) => (event: { target: { value: string } }) => {
    reset()
    setForm((current) => ({ ...current, [key]: event.target.value }))
  }

  function setExtra(id: number, key: 'month' | 'amount', value: string) {
    reset()
    setExtras((list) => list.map((e) => (e.id === id ? { ...e, [key]: value } : e)))
  }

  async function simulate() {
    reset()
    const request = build(form, extras)
    if (typeof request === 'string') {
      setError(request)
      setStatus('error')
      return
    }
    const controller = new AbortController()
    pending.current = controller
    setStatus('processing')
    try {
      const result = await api.financing(request, controller.signal)
      if (controller.signal.aborted) return
      setDone({ result, request })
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
    void simulate()
  }

  const field = (label: string, key: keyof Form, placeholder: string) => (
    <label>
      {label}
      <input
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={form[key]}
        onChange={set(key)}
      />
    </label>
  )

  return (
    <>
      <h1>Simulador de financiamento</h1>
      <p>
        Compare SAC e Price, com amortização extra. É uma simulação: não é proposta nem aprovação de
        crédito.
      </p>
      <form onSubmit={submit} noValidate>
        <fieldset>
          <legend>Financiamento</legend>
          {field('Valor do bem (R$)', 'asset_value', '300.000,00')}
          {field('Entrada (R$)', 'down_payment', '60.000,00')}
          {field('Taxa de juros (%)', 'rate_percent', '10,5')}
          <label>
            Período da taxa
            <select value={form.rate_period} onChange={set('rate_period')}>
              <option value="annual">Ao ano</option>
              <option value="monthly">Ao mês</option>
            </select>
          </label>
          {form.rate_period === 'annual' && (
            <label>
              Tipo da taxa anual
              <select value={form.annual_rate_type} onChange={set('annual_rate_type')}>
                <option value="effective">Efetiva</option>
                <option value="nominal">Nominal (÷ 12)</option>
              </select>
            </label>
          )}
          {field('Prazo (meses)', 'term_months', '360')}
          <label>
            Sistema
            <select value={form.system} onChange={set('system')}>
              <option value="both">SAC e Price</option>
              <option value="sac">Só SAC</option>
              <option value="price">Só Price</option>
            </select>
          </label>
          {field('Renda mensal (opcional)', 'monthly_income', '12.000,00')}
        </fieldset>

        <fieldset>
          <legend>Amortizações extras (opcional)</legend>
          {extras.map((extra, index) => (
            <div key={extra.id} className={styles.row}>
              <label>
                Mês da extra {index + 1}
                <input
                  inputMode="numeric"
                  value={extra.month}
                  onChange={(e) => setExtra(extra.id, 'month', e.target.value)}
                />
              </label>
              <label>
                Valor (R$)
                <input
                  inputMode="decimal"
                  value={extra.amount}
                  onChange={(e) => setExtra(extra.id, 'amount', e.target.value)}
                />
              </label>
              <button
                type="button"
                aria-label={`Remover amortização extra ${index + 1}`}
                onClick={() => {
                  reset()
                  setExtras((list) => list.filter((e) => e.id !== extra.id))
                }}
              >
                Remover
              </button>
            </div>
          ))}
          <div className={styles.row}>
            <button
              type="button"
              onClick={() => {
                reset()
                nextId.current += 1
                setExtras((list) => [...list, { id: nextId.current, month: '', amount: '' }])
              }}
            >
              Adicionar amortização
            </button>
            {extras.length > 0 && (
              <label>
                Efeito da amortização
                <select value={form.extra_strategy} onChange={set('extra_strategy')}>
                  <option value="reduce_term">Reduzir o prazo</option>
                  <option value="reduce_payment">Reduzir a parcela</option>
                </select>
              </label>
            )}
          </div>
        </fieldset>

        <p>
          <button type="submit" disabled={status === 'processing'}>
            Simular
          </button>{' '}
          <button
            type="button"
            onClick={() => {
              reset()
              setForm(EMPTY)
              setExtras([])
            }}
          >
            Limpar
          </button>
        </p>
      </form>
      <UploadStatus status={status} error={error} onRetry={() => void simulate()} />
      {done && <Result result={done.result} request={done.request} />}
      {status === 'idle' && (
        <EmptyState title="Nenhuma simulação ainda">
          Preencha o valor, a taxa e o prazo e clique em Simular.
        </EmptyState>
      )}
    </>
  )
}
