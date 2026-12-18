import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { GoalActionPlan } from '../components/GoalActionPlan.tsx'
import { LineChart } from '../components/LineChart.tsx'
import type { Series } from '../components/LineChart.tsx'
import { PdfButton } from '../components/PdfButton.tsx'
import { DataTable } from '../components/Results.tsx'
import { EmptyState, UploadStatus } from '../components/UploadStatus.tsx'
import type { Status } from '../components/UploadStatus.tsx'
import { api, ApiError } from '../lib/apiClient.ts'
import { decimal, money, parseMoney, parseRate } from '../lib/format.ts'
import type { GoalProduct, GoalRequest, GoalResponse, GoalScenario } from '../types/pf.ts'
import styles from './PfTool.module.css'

const MAX_MONTHS = 600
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
      <GoalActionPlan result={result} request={request} names={PRODUCTS} />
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
  const [form, setForm] = useState<Form>(EMPTY)
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const [done, setDone] = useState<{ result: GoalResponse; request: GoalRequest } | null>(null)
  const pending = useRef<AbortController | null>(null)

  useEffect(() => () => pending.current?.abort(), [])

  // Qualquer mudança invalida o resultado: tela e PDF sempre batem com o formulário.
  function reset() {
    pending.current?.abort()
    setDone(null)
    setError('')
    setStatus('idle')
  }

  async function plan() {
    reset()
    const request = build(form)
    if (typeof request === 'string') {
      setError(request)
      setStatus('error')
      return
    }
    const controller = new AbortController()
    pending.current = controller
    setStatus('processing')
    try {
      const result = await api.goals(request, controller.signal)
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
    void plan()
  }

  const field = (label: string, key: keyof Form, placeholder: string) => (
    <label>
      {label}
      <input
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={form[key]}
        onChange={(event) => {
          reset()
          setForm((current) => ({ ...current, [key]: event.target.value }))
        }}
      />
    </label>
  )

  return (
    <>
      <h1>Planejador de metas</h1>
      <p>
        Compare poupança, CDB e Tesouro Selic com as taxas que você informar. São cenários
        ilustrativos: não são promessa de rendimento nem recomendação de investimento.
      </p>
      <form onSubmit={submit} noValidate>
        <fieldset>
          <legend>Meta: preencha ao menos dois entre aporte, prazo e meta</legend>
          {field('Valor inicial (R$)', 'initial_amount', '1.000,00')}
          {field('Aporte mensal (R$)', 'monthly_contribution', '500,00')}
          {field('Prazo (meses)', 'months', '24')}
          {field('Meta líquida (R$)', 'target_amount', '15.000,00')}
        </fieldset>
        <fieldset>
          <legend>Taxas em %: cada produto só é calculado com as suas</legend>
          {field('Selic ao ano', 'selic_annual_percent', 'Tesouro e poupança')}
          {field('TR ao mês', 'tr_monthly_percent', 'poupança; pode ser 0')}
          {field('CDI ao ano', 'cdi_annual_percent', 'CDB')}
          {field('CDB em % do CDI', 'cdb_percent_of_cdi', '100')}
        </fieldset>
        <p>
          <button type="submit" disabled={status === 'processing'}>
            Projetar
          </button>{' '}
          <button
            type="button"
            onClick={() => {
              reset()
              setForm(EMPTY)
            }}
          >
            Limpar
          </button>
        </p>
      </form>
      <UploadStatus status={status} error={error} onRetry={() => void plan()} />
      {done && <Result result={done.result} request={done.request} />}
      {status === 'idle' && (
        <EmptyState title="Nenhuma projeção ainda">
          Preencha a meta e as taxas e clique em Projetar.
        </EmptyState>
      )}
    </>
  )
}
