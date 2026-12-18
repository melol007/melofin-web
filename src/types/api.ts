// Tipos das respostas da melofin-api, conforme https://api.melofin.tech/openapi.json (v0.1.0).
// Valores monetários chegam como string decimal; datas, em ISO 8601.

export type ErrorResponse = {
  error: { code: string; message: string; details: { field?: string | null; code: string }[] }
}

export type HealthzResponse = { status: 'ok'; version: string; environment: string }

// Fiscal XML Inspector
export type FiscalFinding = {
  code: string
  path: string
  severity: string
  expected: string | null
  found: string | null
  documents: number[]
}

export type DocumentResult = {
  index: number
  sha256: string
  status: 'parsed' | 'rejected'
  error_code: string | null
  model: string | null
  series: string | null
  number: string | null
  masked_access_key: string | null
  issued_at: string | null
  environment: string | null
  has_protocol: boolean | null
  item_count: number | null
  invoice_total: string | null
  issues: { code: string; path: string }[]
  findings: FiscalFinding[]
  truncated: boolean
}

export type NFeAnalysisResponse = {
  summary: { received: number; parsed: number; rejected: number; issues: number; findings: number }
  documents: DocumentResult[]
  batch_findings: FiscalFinding[]
  xsd_validation: 'not_performed'
  signature_validation: 'not_performed'
  sefaz_authorization: 'not_checked'
  limitations: string[]
}

// RTC Readiness
export type RuleOut = {
  rule_id: string
  revision: number
  effective_from: string
  effective_to: string | null
  taxes: string[]
  scope: string
  source: { url: string; act: string; provision: string; consulted_on: string }
}

export type RTCCheckResponse = {
  catalog_version: string
  reference_date: string
  reference_date_source: 'informed' | 'issue_date'
  model: string
  context: Record<string, string>
  item_count: number
  status: 'no_applicable_rules' | 'alerts' | 'no_alerts_from_applied_rules'
  applied_rules: RuleOut[]
  alerts: {
    code: 'required_field_missing' | 'scope_undetermined' | 'items_not_available'
    severity: 'human_review_required'
    items: number[]
    message: string
    rule: RuleOut
  }[]
  limitations: string[]
}

// Conciliação OFX + CSV
export type ReconciliationResponse = {
  summary: {
    bank_transactions: number
    ledger_rows: number
    matches: number
    ambiguous: number
    unmatched_bank: number
    unmatched_ledger: number
    rejected_bank: number
    rejected_ledger: number
  }
  interpretation: {
    delimiter: string
    decimal_format: 'br' | 'en'
    date_format: 'iso' | 'dmy' | 'mdy'
    ledger_sign: 'same' | 'inverted'
    window_days: number
  }
  bank: {
    position: number
    statement: number
    date: string
    amount: string
    currency: string | null
  }[]
  ledger: { line: number; date: string; amount: string }[]
  matches: {
    kind: 'one_to_one' | 'grouped' | 'partial' | 'amount_divergence' | 'date_divergence'
    basis: 'reference' | 'same_day' | 'date_window'
    bank: number[]
    ledger: number[]
    difference: string
  }[]
  ambiguous: {
    side: 'bank' | 'ledger'
    item: number
    candidates: number[]
    candidate_count: number
  }[]
  unmatched_bank: number[]
  unmatched_ledger: number[]
  duplicate_bank: number[][]
  duplicate_ledger: number[][]
  bank_issues: { transaction: number; code: string }[]
  ledger_issues: { line: number; code: string }[]
  limitations: string[]
}

// Audit Lens
export type JournalAnalysisResponse = {
  file_sha256: string
  rows_analyzed: number
  rows_rejected: number
  total_absolute: string
  delimiter: string
  decimal_format: 'br' | 'en'
  date_format: 'iso' | 'dmy' | 'mdy'
  parameters: {
    seed: number
    sample_size: number
    outlier_threshold: string
    round_multiple: string
    concentration_threshold: string
  }
  findings: { code: string; lines: number[]; line_count: number; metric: string | null }[]
  finding_count: number
  not_evaluated: string[]
  benford: {
    status: 'exploratory_signal' | 'insufficient_data'
    rows: number
    observed: string[]
    expected: string[]
    mean_absolute_deviation: string | null
    note: string
  }
  sample: { line: number; date: string; amount: string }[]
  row_issues: { line: number; code: string }[]
  limitations: string[]
}

// AP Three-Way Match
export type CheckStatus = 'ok' | 'divergent' | 'unverified' | 'not_found' | 'not_checked'

export type Settlement =
  | 'paid'
  | 'paid_off_date'
  | 'partial'
  | 'amount_divergence'
  | 'ambiguous'
  | 'not_found'
  | 'not_checked'

export type Notice = 'homologation_environment' | 'not_a_purchase'

export type ThreeWayResponse = {
  rules_version: string
  matching_rules_version: string
  /** Linhas do CSV tratadas como estorno. */
  credit_lines: number[]
  sources: string[]
  documents: {
    index: number
    sha256: string
    error_code: string | null
    number: string | null
    masked_access_key: string | null
    total: string | null
    parse_issues: number
  }[]
  invoices: {
    index: number
    duplicate_of: number | null
    payable_lines: number[]
    supplier: CheckStatus
    document: CheckStatus
    amount: CheckStatus
    due_date: CheckStatus
    settlement: Settlement
    amount_difference: string | null
    payments: number[]
    notices: Notice[]
  }[]
  payables: {
    line: number
    date: string
    due_date: string | null
    amount: string
    settlement: Settlement
    payments: number[]
  }[]
  payables_without_invoice: number[]
  ambiguous_payables: number[]
  duplicate_payables: number[][]
  unmatched_payments: { position: number; date: string; amount: string }[]
  row_issues: { source: string; position: number; code: string }[]
  incomplete: boolean
  limitations: string[]
}

// Cotações
export type Quote = {
  symbol: string
  status: 'delayed' | 'stale' | 'unavailable' | 'demo'
  price: string | null
  change_percent: string | null
  market_time: string | null
  age_seconds: number | null
}

export type QuotesResponse = {
  mode: 'live_feed' | 'demonstration'
  source: string | null
  currency: 'BRL'
  cache_seconds: number
  failure: 'rate_limited' | 'source_unavailable' | 'invalid_response' | null
  quotes: Quote[]
  notice: string
}
