import { useEffect, useState } from 'react'
import { GoalActionPlan } from '../components/GoalActionPlan.tsx'
import { MoneyInput } from '../components/MoneyInput.tsx'
import { LineChart } from '../components/LineChart.tsx'
import type { Series } from '../components/LineChart.tsx'
import { PdfButton } from '../components/PdfButton.tsx'
import { DataTable, SummaryCards } from '../components/Results.tsx'
import { api, ApiError } from '../lib/apiClient.ts'
import { decimal, money, parseMoney, parseRate } from '../lib/format.ts'
import { loadRates } from '../lib/rates.ts'
import type { GoalProduct, GoalRequest, GoalResponse, GoalScenario } from '../types/pf.ts'
import styles from './PfTool.module.css'

const MAX_MONTHS = 600
const SLIDER_MONTHS = 360
const WAIT_MS = 350
type Mode = 'guided' | 'full'
const MODES: Record<Mode, { title: string; text: string; icon: string }> = {
  guided: {
    title: 'Quero atingir uma Meta',
    text: 'Diga o valor e o prazo: mostramos quanto guardar por mês.',
    icon: 'M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l8-8M16 4h4v4',
  },
  full: {
    title: 'Simulação Personalizada',
    text: 'Combine aporte, prazo, valor inicial e meta como quiser.',
    icon: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6',
  },
}
const PRODUCTS: Record<GoalProduct, { name: string; color: string; dash?: string }> = {
  poupanca: { name: 'Poupança', color: '#008a6e' },
  cdb: { name: 'CDB', color: '#c2410c', dash: '8 4' },
  tesouro_selic: { name: 'Tesouro Selic', color: '#2a78d6', dash: '2 3' },
}
const SOLVED = {
  balance: 'Saldo ao fim do prazo, em cada produto.',
  monthly_contribution: 'Aporte mensal necessário para chegar à meta líquida, em cada produto.',
  months: 'Prazo necessário para chegar à meta líquida, em cada produto.',
}

const EMPTY = {
  initial_amount: '',
  monthly_contribution: '',
  months: '',
  target_amount: '',
  selic_annual_percent: '',
  tr_monthly_percent: '',
  cdi_annual_percent: '',
  cdb_percent_of_cdi: '',
}

type Form = typeof EMPTY
const RATE_KEYS = [
  'selic_annual_percent',
  'tr_monthly_percent',
  'cdi_annual_percent',
  'cdb_percent_of_cdi',
] as const

/** Valida o que foi digitado e monta o corpo da API; devolve a mensagem se algo faltar. */
function build(form: Form): GoalRequest | string {
  const amounts: Partial<Record<'initial_amount' | 'monthly_contribution' | 'target_amount', string>> = {}
  for (const [key, label] of [
    ['initial_amount', 'O valor inicial'],
    ['monthly_contribution', 'O aporte mensal'],
    ['target_amount', 'A meta'],
  ] as const) {
    if (!form[key].trim()) continue
    const value = parseMoney(form[key])
    if (value === null) return `${label} não é um valor válido.`
    amounts[key] = value
  }

  let months: number | undefined
  if (form.months.trim()) {
    months = Number(form.months)
    if (!Number.isInteger(months) || months < 1 || months > MAX_MONTHS) {
      return `O prazo deve ser um número de meses entre 1 e ${MAX_MONTHS}.`
    }
  }
  const given = [amounts.monthly_contribution, months, amounts.target_amount]
  if (given.filter((value) => value !== undefined).length < 2) {
    return 'Preencha ao menos dois: aporte mensal, prazo e meta.'
  }

  const rates: GoalRequest['rates'] = {}
  for (const key of RATE_KEYS) {
    if (!form[key].trim()) continue
    const value = parseRate(form[key])
    if (value === null) return 'Informe as taxas em %, como 10,5.'
    rates[key] = value
  }

  return { ...amounts, ...(months !== undefined && { months }), rates }
}

/** Linhas do gráfico: saldo bruto de cada produto e, se o aporte for o mesmo, o total aplicado. */
function chartSeries(result: GoalResponse, initial: number) {
  const shown = result.scenarios.filter((s) => s.evolution.length > 0)
  const series: Series[] = shown.map((s) => ({
    ...PRODUCTS[s.product],
    values: [initial, ...s.evolution.map((point) => Number(point.gross_balance))],
  }))
  if (shown.length > 0 && new Set(shown.map((s) => s.monthly_contribution)).size === 1) {
    const longest = shown.reduce((a, b) => (b.evolution.length > a.evolution.length ? b : a))
    series.push({
      name: 'Total aplicado',
      color: '#71717a',
      dash: '1 6',
      values: [initial, ...longest.evolution.map((point) => Number(point.contributed))],
    })
  }
  return series
}

const optional = (value: string | null) => (value === null ? '—' : money(value))

function target(scenario: GoalScenario) {
  if (scenario.target_reached === null) return '—'
  if (scenario.target_reached) return 'Sim'
  return scenario.months === null ? `Não em ${MAX_MONTHS} meses` : 'Não'
}

function Result({ result, request }: { result: GoalResponse; request: GoalRequest }) {
  const series = chartSeries(result, Number(request.initial_amount ?? 0))

  return (
    <div className={styles.result}>
      <p>{SOLVED[result.solved_for]}</p>
      <GoalActionPlan key={JSON.stringify(request)} result={result} request={request} names={PRODUCTS} />
      {result.solved_for === 'monthly_contribution' && (
        <SummaryCards
          items={result.scenarios.map((s) => ({
            label: `${PRODUCTS[s.product].name}: guarde por mês`,
            value: money(s.monthly_contribution),
          }))}
        />
      )}
      <DataTable
        caption="Comparação"
        rows={result.scenarios}
        columns={[
          { header: 'Produto', cell: (s) => PRODUCTS[s.product].name },
          { header: 'Meses', cell: (s) => s.months ?? '—', numeric: true },
          { header: 'Aporte', cell: (s) => money(s.monthly_contribution), numeric: true },
          { header: 'Aplicado', cell: (s) => optional(s.total_contributed), numeric: true },
          { header: 'Bruto', cell: (s) => optional(s.gross_balance), numeric: true },
          { header: 'IR', cell: (s) => optional(s.income_tax), numeric: true },
          { header: 'IOF', cell: (s) => optional(s.iof), numeric: true },
          { header: 'Custódia', cell: (s) => optional(s.custody_fee), numeric: true },
          { header: 'Líquido', cell: (s) => optional(s.net_balance), numeric: true },
          { header: 'Meta', cell: target },
        ]}
      />
      {series.length > 0 && (
        <>
          <LineChart
            label="Evolução do saldo bruto"
            series={series}
            format={money}
            missing="encerrado"
          />
          <p>O gráfico mostra o saldo antes de IR, IOF e custódia; o líquido está na tabela.</p>
        </>
      )}
      <PdfButton
        load={(signal) => api.goalsPdf(request, signal)}
        filename="melofin-meta.pdf"
      />
      <section aria-labelledby="limites">
        <h2 id="limites">Como foi calculado e limites</h2>
        <ul>
          {[...result.assumptions, ...result.limitations].map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
        <p>
          Taxas mensais usadas:{' '}
          {result.scenarios
            .map((s) => `${PRODUCTS[s.product].name} ${decimal(s.monthly_rate_percent)}%`)
            .join(' · ')}
          .
        </p>
        <h3>Fontes das regras (consultadas em {result.rules_consulted_on.split('-').reverse().join('/')})</h3>
        <ul>
          {result.sources.map((source) => (
            <li key={source.id}>
              <a href={source.url} target="_blank" rel="noopener noreferrer">
                {source.title}
              </a>
            </li>
          ))}
        </ul>
        <p>Versão das regras: {result.rules_version}.</p>
      </section>
    </div>
  )
}

export function Goals({ onUsed }: { onUsed?: () => void }) {
  const [mode, setMode] = useState<Mode | null>(null)
  const [form, setForm] = useState<Form>(EMPTY)
  const [ratesNote, setRatesNote] = useState('Buscando as taxas…')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [done, setDone] = useState<{ result: GoalResponse; request: GoalRequest } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void loadRates(controller.signal).then(({ rates, fresh }) => {
      if (controller.signal.aborted) return
      // Só preenche o que a pessoa ainda não digitou.
      setForm((current) => ({
        ...current,
        selic_annual_percent: current.selic_annual_percent || rates.selic,
        tr_monthly_percent: current.tr_monthly_percent || rates.tr,
        cdi_annual_percent: current.cdi_annual_percent || rates.cdi,
        cdb_percent_of_cdi: current.cdb_percent_of_cdi || '100',
      }))
      setRatesNote(
        fresh
          ? 'Taxas preenchidas com os valores mais recentes do Banco Central. Pode editar.'
          : 'Alguma série não respondeu: usamos o último valor conhecido. Pode editar.',
      )
    })
    return () => controller.abort()
  }, [])

  // No modo guiado o aporte é a resposta, então nunca é enviado.
  const used = mode === 'guided' ? { ...form, monthly_contribution: '' } : form
  const built = build(used)
  // Sem Selic nem CDI não há produto para calcular: espera as taxas chegarem.
  const hasRates = Boolean(used.selic_annual_percent || used.cdi_annual_percent)
  const ready = hasRates && (mode !== 'guided' || Boolean(used.target_amount && used.months))
  const key = mode && ready && typeof built !== 'string' ? JSON.stringify(built) : ''
  const hint = mode && typeof built === 'string' ? built : ''
  const stale = done !== null && JSON.stringify(done.request) !== key

  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      const request = JSON.parse(key) as GoalRequest
      try {
        const result = await api.goals(request, controller.signal)
        if (controller.signal.aborted) return
        setError('')
        setDone({ result, request })
        onUsed?.()
      } catch (failure) {
        if (controller.signal.aborted) return
        setDone(null)
        setError(failure instanceof ApiError ? failure.message : 'Ocorreu um erro inesperado.')
      }
    }, WAIT_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
    // onUsed muda a cada render do App e não deve disparar outra consulta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])

  function set(name: keyof Form, value: string) {
    setError('')
    setForm((current) => ({ ...current, [name]: value }))
  }

  function choose(next: Mode | null) {
    setMode(next)
    setDone(null)
    setError('')
    if (next === 'guided') setForm((current) => ({ ...current, months: current.months || '24' }))
  }

  // Meta de um milhão já calculada; prazo e valor inicial ficam para ajustar.
  function firstMillion() {
    choose('guided')
    setForm((current) => ({ ...current, target_amount: '1.000.000,00', months: '120' }))
  }

  const amount = (label: string, name: keyof Form, placeholder: string) => (
    <label>
      {label}
      <MoneyInput placeholder={placeholder} value={form[name]} onChange={(v) => set(name, v)} />
    </label>
  )
  const field = (label: string, name: keyof Form, placeholder: string) => (
    <label>
      {label}
      <input
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={form[name]}
        onChange={(event) => set(name, event.target.value)}
      />
    </label>
  )

  return (
    <>
      <h1>Planejador de metas</h1>
      <p>
        Compare poupança, CDB e Tesouro Selic. São cenários ilustrativos: não são promessa de
        rendimento nem recomendação de investimento.
      </p>
      {mode === null ? (
        <>
        <div className={styles.goals}>
          {(Object.keys(MODES) as Mode[]).map((item) => (
            <button key={item} type="button" onClick={() => choose(item)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={MODES[item].icon} />
              </svg>
              <strong>{MODES[item].title}</strong>
              <span>{MODES[item].text}</span>
            </button>
          ))}
        </div>
        <button type="button" className={styles.million} onClick={firstMillion}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 5M17 6h3a3 3 0 0 1-3 5M12 14v4M8 21h8M9.500 21v-3h5v3" />
          </svg>
          <span>
            <strong>Primeiro Milhão</strong>
            <small>Simule quanto investir por mês para conquistar R$ 1.000.000,00</small>
          </span>
          <i aria-hidden="true">→</i>
        </button>
        </>
      ) : (
        <>
          <p className={styles.row}>
            <strong>{MODES[mode].title}</strong>
            <button type="button" onClick={() => choose(null)}>
              Trocar modo
            </button>
          </p>
          <form onSubmit={(event) => event.preventDefault()} noValidate>
            <fieldset>
              <legend>
                {mode === 'guided'
                  ? 'Sua meta'
                  : 'Preencha ao menos dois entre aporte, prazo e meta'}
              </legend>
              {amount('Valor da meta (R$)', 'target_amount', '50.000,00')}
              {amount('Quanto já tem (R$)', 'initial_amount', '5.000,00')}
              {mode === 'full' && amount('Aporte mensal (R$)', 'monthly_contribution', '500,00')}
              {mode === 'full' ? (
                field('Prazo (meses)', 'months', '24')
              ) : (
                <div className={`${styles.down} ${styles.slider}`}>
                  <label>
                    Prazo: {form.months} meses
                    <input
                      type="range"
                      min={1}
                      max={SLIDER_MONTHS}
                      value={Number(form.months) || 1}
                      aria-valuetext={`${form.months} meses`}
                      onChange={(event) => set('months', event.target.value)}
                    />
                  </label>
                </div>
              )}
            </fieldset>
            <fieldset>
              <legend>Taxas em %</legend>
              {field('Selic ao ano', 'selic_annual_percent', '13,75')}
              {field('TR ao mês', 'tr_monthly_percent', '0,17')}
              {field('CDI ao ano', 'cdi_annual_percent', '13,65')}
              {field('CDB em % do CDI', 'cdb_percent_of_cdi', '100')}
              <p className={styles.full}>{ratesNote}</p>
            </fieldset>
          </form>
          {error && (
            <p role="alert">
              {error}{' '}
              <button type="button" onClick={() => setAttempt((n) => n + 1)}>
                Tentar de novo
              </button>
            </p>
          )}
          <p role="status">
            {hint ||
              (mode === 'guided' && !form.target_amount
                ? 'Informe o valor da meta para ver o aporte.'
                : key && (!done || stale) && !error
                  ? 'Calculando…'
                  : '')}
          </p>
          {done && key && (
            <div className={stale ? styles.stale : undefined} aria-busy={stale}>
              <Result result={done.result} request={done.request} />
            </div>
          )}
        </>
      )}
    </>
  )
}
