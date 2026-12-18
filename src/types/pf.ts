// Contratos de Pessoa Física da melofin-api. Valores monetários são strings decimais.

export type AmortizationSystem = 'sac' | 'price'

export type FinancingRequest = {
  asset_value: string
  down_payment?: string
  rate_percent: string
  rate_period: 'monthly' | 'annual'
  annual_rate_type?: 'effective' | 'nominal'
  term_months: number
  system: AmortizationSystem | 'both'
  extra_amortizations?: { month: number; amount: string }[]
  extra_strategy?: 'reduce_term' | 'reduce_payment'
  monthly_income?: string
}

export type ScheduleRow = {
  month: number
  payment: string
  interest: string
  amortization: string
  extra_amortization: string
  balance: string
}

export type FinancingSummary = {
  months: number
  first_payment: string
  last_payment: string
  highest_payment: string
  total_interest: string
  total_extra_amortization: string
  total_paid: string
  total_cost: string
}

export type FinancingResponse = {
  rules_version: string
  financed_amount: string
  down_payment: string
  monthly_rate_percent: string
  term_months: number
  results: {
    system: AmortizationSystem
    summary: FinancingSummary
    income_commitment: {
      first_payment_percent: string
      highest_payment_percent: string
      note: string
    } | null
    extra_effect: { interest_saved: string; months_saved: number } | null
    schedule: ScheduleRow[]
  }[]
  assumptions: string[]
  limitations: string[]
}
