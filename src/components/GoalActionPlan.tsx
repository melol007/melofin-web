import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/apiClient.ts'
import { money } from '../lib/format.ts'
import type { GoalProduct, GoalRequest, GoalResponse } from '../types/pf.ts'
import { SummaryCards } from './Results.tsx'
import styles from '../pages/PfTool.module.css'

const MAX_MONTHS = 600
const WAIT_MS = 400 // só consulta quando a barra para, para não estourar o limite da API
const monthYear = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })

function dateAfter(months: number) {
  const today = new Date()
  return monthYear.format(new Date(today.getFullYear(), today.getMonth() + months, 1))
}

type Props = {
  result: GoalResponse
  request: GoalRequest
  names: Record<GoalProduct, { name: string }>
}

/** "Como chegar lá": aparece quando algum produto não alcança a meta com os valores informados. */
export function GoalActionPlan({ result, request, names }: Props) {
  const missed = result.scenarios.filter((s) => s.target_reached === false)
  // Começa pelo produto que chega mais perto da meta.
  const closest = [...missed].sort((a, b) => Number(b.net_balance) - Number(a.net_balance))[0]
  const [product, setProduct] = useState(closest?.product)
  const [months, setMonths] = useState(request.months ?? 60)
  // Aporte necessário por prazo já consultado (a mesma resposta vale para todos os produtos).
  const [known, setKnown] = useState<Record<number, Partial<Record<GoalProduct, string>>>>({})
  const [error, setError] = useState('')

  const scenario = missed.find((s) => s.product === product) ?? closest
  const plan = scenario?.action_plan
  const atDeadline = months === request.months && plan
  const required = atDeadline ? plan.required_contribution : known[months]?.[scenario?.product]

  useEffect(() => {
    if (!scenario || required !== undefined) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setError('')
      try {
        const answer = await api.goals(
          { ...request, monthly_contribution: undefined, months },
          controller.signal,
        )
        setKnown((current) => ({
          ...current,
          [months]: Object.fromEntries(
            answer.scenarios.map((s) => [s.product, s.monthly_contribution]),
          ),
        }))
      } catch (failure) {
        if (controller.signal.aborted) return
        setError(failure instanceof ApiError ? failure.message : 'Ocorreu um erro inesperado.')
      }
    }, WAIT_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [months, request, required, scenario])

  if (!scenario) return null

  const current = Number(request.monthly_contribution ?? 0)
  const needed = plan?.months_needed ?? null
  const base = request.months ?? 1
  const longest = Math.min(MAX_MONTHS, Math.max(needed ?? 0, base * 2, base + 12, 120))
  const extra = required === undefined ? null : Number(required) - current

  return (
    <section aria-labelledby="plano" className={styles.plan}>
      <h2 id="plano">Como chegar lá</h2>
      {missed.length > 1 && (
        <label>
          Produto
          <select value={scenario.product} onChange={(e) => setProduct(e.target.value as GoalProduct)}>
            {missed.map((s) => (
              <option key={s.product} value={s.product}>
                {names[s.product].name}
              </option>
            ))}
          </select>
        </label>
      )}
      {plan ? (
        <SummaryCards
          items={[
            { label: `Faltam, em ${request.months} meses`, value: money(plan.shortfall) },
            { label: 'Aporte para cumprir o prazo', value: `${money(plan.required_contribution)}/mês` },
            {
              label: `Mantendo ${money(current)} por mês`,
              value:
                needed === null
                  ? `mais de ${MAX_MONTHS} meses`
                  : `${needed} meses (+${needed - base})`,
            },
          ]}
        />
      ) : (
        <p>
          Com o aporte atual a meta não é alcançada em {MAX_MONTHS} meses. Escolha um prazo para ver o
          aporte necessário.
        </p>
      )}
      <div className={styles.slider}>
        <label>
          Ajuste o prazo: {months} meses
          <input
            type="range"
            min={request.months ?? 1}
            max={longest}
            value={months}
            aria-valuetext={`${months} meses`}
            onChange={(e) => setMonths(Number(e.target.value))}
          />
        </label>
        <div className={styles.answer} aria-live="polite">
          <p>
            <span>Aporte mensal necessário</span>
            <strong>{required === undefined ? 'calculando…' : money(required)}</strong>
            {extra !== null && current > 0 && (
              <small>
                {extra > 0 ? `${money(extra)} a mais que hoje` : 'o aporte atual já basta'}
              </small>
            )}
          </p>
          <p>
            <span>Conquista estimada</span>
            <strong>{dateAfter(months)}</strong>
            <small>começando neste mês</small>
          </p>
        </div>
        {error && required === undefined && <p role="alert">{error}</p>}
      </div>
    </section>
  )
}
