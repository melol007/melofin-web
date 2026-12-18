// Contratos de Pessoa Física da melofin-api. Valores monetários são strings decimais.

/** Campos opcionais do formulário, como a API os recebe. */
export type InvoiceOptions = Partial<
  Record<
    | 'monthly_budget'
    | 'declared_total'
    | 'monthly_income'
    | 'statement_date'
    | 'purchase_sign'
    | 'date_column'
    | 'amount_column'
    | 'description_column'
    | 'delimiter'
    | 'decimal_format'
    | 'date_format'
    | 'encoding',
    string
  >
>

export type InvoiceEntry = {
  id: number
  file: number
  position: number
  date: string
  /** Compra positiva; estorno e pagamento negativos. */
  amount: string
  description: string
  merchant: string
  kind: 'purchase' | 'refund' | 'payment'
  category: string
  category_confidence: 'high' | 'medium' | 'low'
  installment_number: number | null
  installment_total: number | null
  duplicate_status: 'confirmed' | 'possible' | null
  atypical: boolean
}

export type InvoiceShare = { name: string; total: string; count: number; percent: string }

export type IncomeAnalysis = {
  monthly_income: string
  months_considered: number
  monthly_total: string
  committed_percent: string
  remaining: string
  categories: {
    name: string
    monthly_total: string
    percent: string
    limit_percent: string
    status: 'equilibrada' | 'atencao'
  }[]
  groups: {
    name: 'essenciais' | 'estilo_de_vida' | 'poupanca'
    percent: string
    limit_percent: string
    status: 'equilibrada' | 'atencao'
  }[]
  note: string
}

export type InvoiceResponse = {
  income_analysis: IncomeAnalysis | null
  rules_version: string
  files: { index: number; status: 'read' | 'duplicate_file'; entries: number }[]
  summary: {
    period_start: string
    period_end: string
    purchases: string
    refunds: string
    net_spending: string
    payments: string
    future_installments: string
    declared_total: string | null
    difference_to_declared: string | null
  }
  by_category: InvoiceShare[]
  by_month: InvoiceShare[]
  top_merchants: InvoiceShare[]
  top_merchants_percent: string
  recurring: {
    merchant: string
    months: string[]
    typical_amount: string
    confidence: 'high' | 'medium'
  }[]
  budget: {
    month: string
    spent: string
    budget: string
    used_percent: string
    exceeded: boolean
  }[]
  entries: InvoiceEntry[]
  issues: { file: number; position: number; code: string }[]
  limitations: string[]
}

export type GoalProduct = 'poupanca' | 'cdb' | 'tesouro_selic'

export type GoalRequest = {
  initial_amount?: string
  monthly_contribution?: string
  months?: number
  target_amount?: string
  rates: {
    selic_annual_percent?: string
    tr_monthly_percent?: string
    cdi_annual_percent?: string
    cdb_percent_of_cdi?: string
  }
}

export type GoalScenario = {
  product: GoalProduct
  monthly_rate_percent: string
  target_reached: boolean | null
  months: number | null
  monthly_contribution: string
  total_contributed: string | null
  gross_balance: string | null
  iof: string | null
  income_tax: string | null
  custody_fee: string | null
  net_balance: string | null
  net_gain: string | null
  /** Só quando aporte, prazo e meta foram informados e a meta não é alcançada. */
  action_plan: {
    shortfall: string
    required_contribution: string
    months_needed: number | null
  } | null
  /** Do mês 1 em diante; saldo bruto. */
  evolution: { month: number; contributed: string; gross_balance: string }[]
}

export type GoalResponse = {
  rules_version: string
  rules_consulted_on: string
  solved_for: 'balance' | 'monthly_contribution' | 'months'
  scenarios: GoalScenario[]
  sources: { id: string; title: string; url: string }[]
  assumptions: string[]
  limitations: string[]
}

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
  asset_type?: AssetType
}

export type AssetType = 'auto' | 'imovel'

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
    recommended_minimum_income: string
    amortization_impact: {
      strategy: 'reduce_term' | 'reduce_payment'
      months_reduced: number
      interest_saved: string
      reference_month: number | null
      payment_without_extra: string | null
      payment_with_extra: string | null
      payment_reduction: string
    } | null
    schedule: ScheduleRow[]
  }[]
  assumptions: string[]
  limitations: string[]
}
