import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { LineChart } from '../components/LineChart.tsx'
import { MoneyInput } from '../components/MoneyInput.tsx'
import { PdfButton } from '../components/PdfButton.tsx'
import { DataTable, SummaryCards } from '../components/Results.tsx'
import { EmptyState, UploadStatus } from '../components/UploadStatus.tsx'
import type { Status } from '../components/UploadStatus.tsx'
import { api, ApiError } from '../lib/apiClient.ts'
import { decimal, maskMoney, money, parseMoney, parseRate } from '../lib/format.ts'
import type {
  AmortizationSystem,
  AssetType,
  FinancingRequest,
  FinancingResponse,
} from '../types/pf.ts'
import styles from './PfTool.module.css'

const MAX_TERM = 420
const PAGE_SIZE = 24
const MIN_DOWN = 20
const MAX_SLIDER = 90
type Goal = {
  title: string
  text: string
  term: string
  icon: string
  asset: string
  /** Taxa de referência, na unidade sugerida e na equivalente. */
  period: 'annual' | 'monthly'
  rates: { annual: string; monthly: string }
}

const GOALS: Record<AssetType, Goal> = {
  auto: {
    title: 'Financiar Automóvel',
    text: 'Entrada mínima de 20% e prazo sugerido de 48 meses.',
    term: '48',
    asset: '60.000,00',
    period: 'monthly',
    rates: { annual: '21,70', monthly: '1,65' },
    icon: 'M3 16v-4l2.5-5.5h13L21 12v4M3 12h18M5 16v2.5M19 16v2.5M3 16h18M7 14h.01M17 14h.01',
  },
  imovel: {
    title: 'Financiar Imóvel',
    text: 'Entrada mínima de 20% e prazo sugerido de 360 meses.',
    term: '360',
    asset: '350.000,00',
    period: 'annual',
    rates: { annual: '10,49', monthly: '0,83' },
    icon: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5',
  },
}

/** Centavos de um valor digitado; 0 quando vazio ou inválido. */
const cents = (text: string) => Math.round(Number(parseMoney(text) ?? 0) * 100)
const fromCents = (value: number) => maskMoney((value / 100).toFixed(2).replace('.', ','), true)
const share = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
const SYSTEMS: Record<AmortizationSystem, { name: string; color: string; dash?: string }> = {
  sac: { name: 'SAC', color: '#008a6e' },
  price: { name: 'Price', color: '#c2410c', dash: '6 4' },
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
      <section aria-labelledby="renda">
        <h2 id="renda">Renda líquida mínima recomendada</h2>
        <SummaryCards
          items={result.results.map((r) => ({
            label: `${SYSTEMS[r.system].name}: maior parcela em 30% da renda`,
            value: money(r.recommended_minimum_income),
          }))}
        />
      </section>
      {result.results.some((r) => r.amortization_impact) && (
        <section aria-labelledby="amortizacao" className={styles.impact}>
          <h2 id="amortizacao">O que a amortização extra economizou</h2>
          {result.results.map(
            ({ system, amortization_impact: impact }) =>
              impact && (
                <div key={system}>
                  <h3>{SYSTEMS[system].name}</h3>
                  <SummaryCards
                    items={[
                      { label: 'Meses a menos no prazo', value: String(impact.months_reduced) },
                      {
                        label: impact.reference_month
                          ? `Queda da parcela no mês ${impact.reference_month}`
                          : 'Queda da parcela',
                        value: money(impact.payment_reduction),
                      },
                      { label: 'Juros economizados', value: money(impact.interest_saved) },
                    ]}
                  />
                </div>
              ),
          )}
        </section>
      )}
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
        </div>
      ))}
      <LineChart label="Saldo devedor" series={series} format={money} />
      <PdfButton
        load={(signal) => api.financingPdf(request, signal)}
        filename="melofin-financiamento.pdf"
      />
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
  const [goal, setGoal] = useState<AssetType | null>(null)
  const [form, setForm] = useState<Form>(EMPTY)
  // Entrada definida pela barra (percentual) ou pelo valor digitado.
  const [percent, setPercent] = useState<number | null>(MIN_DOWN)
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

  const assetCents = cents(form.asset_value)
  // Arredonda para cima, para os 20% nunca virarem 19,99%.
  const down =
    percent === null
      ? form.down_payment
      : assetCents
        ? fromCents(Math.ceil((assetCents * percent) / 100))
        : ''
  const downCents = cents(down)
  const downShare = percent ?? (assetCents ? (downCents * 100) / assetCents : 0)
  const belowMinimum = assetCents > 0 && downCents * 100 < assetCents * MIN_DOWN

  function start(choice: AssetType | null) {
    reset()
    setGoal(choice)
    const preset = choice && GOALS[choice]
    setForm(
      preset
        ? {
            ...EMPTY,
            asset_value: preset.asset,
            term_months: preset.term,
            rate_period: preset.period,
            rate_percent: preset.rates[preset.period],
          }
        : EMPTY,
    )
    setPercent(MIN_DOWN)
    setExtras([])
  }

  // A taxa de referência acompanha a troca de período; uma taxa digitada fica como está.
  function setPeriod(period: 'annual' | 'monthly') {
    reset()
    setForm((current) => {
      const rates = goal && GOALS[goal].rates
      const untouched =
        rates && current.rate_percent === rates[current.rate_period as 'annual' | 'monthly']
      return {
        ...current,
        rate_period: period,
        rate_percent: untouched ? rates[period] : current.rate_percent,
      }
    })
  }

  const setMoney = (key: 'asset_value' | 'monthly_income') => (value: string) => {
    reset()
    setForm((current) => ({ ...current, [key]: value }))
  }

  function setExtra(id: number, key: 'month' | 'amount', value: string) {
    reset()
    setExtras((list) => list.map((e) => (e.id === id ? { ...e, [key]: value } : e)))
  }

  async function simulate() {
    reset()
    const built = build({ ...form, down_payment: down }, extras)
    const request =
      belowMinimum ? `A entrada mínima é de ${MIN_DOWN}% do valor do bem.` : built
    if (typeof request === 'string') {
      setError(request)
      setStatus('error')
      return
    }
    if (goal) request.asset_type = goal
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

  if (goal === null) {
    return (
      <>
        <h1>Simulador de financiamento</h1>
        <p>O que você quer financiar?</p>
        <div className={styles.goals}>
          {(Object.keys(GOALS) as AssetType[]).map((key) => (
            <button key={key} type="button" onClick={() => start(key)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={GOALS[key].icon} />
              </svg>
              <strong>{GOALS[key].title}</strong>
              <span>{GOALS[key].text}</span>
            </button>
          ))}
        </div>
      </>
    )
  }

  return (
    <>
      <h1>Simulador de financiamento</h1>
      <p>
        Compare SAC e Price, com amortização extra. É uma simulação: não é proposta nem aprovação de
        crédito.
      </p>
      <p className={styles.row}>
        <strong>{GOALS[goal].title}</strong>
        <button type="button" onClick={() => start(null)}>
          Trocar objetivo
        </button>
      </p>
      <form onSubmit={submit} noValidate>
        <fieldset>
          <legend>Financiamento</legend>
          <label>
            Valor do bem (R$)
            <MoneyInput
              placeholder={GOALS[goal].asset}
              value={form.asset_value}
              onChange={setMoney('asset_value')}
            />
          </label>
          <label>
            Entrada (R$)
            <MoneyInput
              placeholder={goal === 'auto' ? '12.000,00' : '70.000,00'}
              value={down}
              aria-invalid={belowMinimum || undefined}
              aria-describedby="entrada-resumo"
              onChange={(value) => {
                reset()
                setPercent(null)
                setForm((current) => ({ ...current, down_payment: value }))
              }}
            />
          </label>
          <div className={styles.down}>
            <label>
              Percentual de entrada
              <input
                type="range"
                min={MIN_DOWN}
                max={MAX_SLIDER}
                step={1}
                value={Math.min(MAX_SLIDER, Math.max(MIN_DOWN, Math.round(downShare)))}
                aria-valuetext={`${share.format(downShare)}%`}
                onChange={(e) => {
                  reset()
                  setPercent(Number(e.target.value))
                }}
              />
            </label>
            <p id="entrada-resumo" aria-live="polite">
              Entrada: {share.format(downShare)}%
              {assetCents > 0 && ` (${money(downCents / 100)})`} · Valor financiado:{' '}
              {share.format(Math.max(0, 100 - downShare))}%
              {assetCents > 0 && ` (${money(Math.max(0, assetCents - downCents) / 100)})`}
            </p>
            {belowMinimum && (
              <p role="alert">
                A entrada mínima é de {MIN_DOWN}% (
                {money(Math.ceil((assetCents * MIN_DOWN) / 100) / 100)}).{' '}
                <button
                  type="button"
                  onClick={() => {
                    reset()
                    setPercent(MIN_DOWN)
                  }}
                >
                  Usar {MIN_DOWN}%
                </button>
              </p>
            )}
          </div>
          {field('Taxa de juros (%)', 'rate_percent', '10,5')}
          <label>
            Período da taxa
            <select
              value={form.rate_period}
              onChange={(e) => setPeriod(e.target.value as 'annual' | 'monthly')}
            >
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
          <label>
            Renda mensal (opcional)
            <MoneyInput
              placeholder="12.000,00"
              value={form.monthly_income}
              onChange={setMoney('monthly_income')}
            />
          </label>
          {form.rate_percent === GOALS[goal].rates[form.rate_period as 'annual' | 'monthly'] && (
            <p className={styles.full}>Taxa média de referência pré-preenchida (editável).</p>
          )}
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
                <MoneyInput
                  value={extra.amount}
                  onChange={(value) => setExtra(extra.id, 'amount', value)}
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
            onClick={() => start(goal)}
          >
            Restaurar valores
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
