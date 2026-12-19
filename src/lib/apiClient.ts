import type {
  ErrorResponse,
  JournalAnalysisResponse,
  NFeAnalysisResponse,
  ReconciliationResponse,
  RTCCheckResponse,
  ThreeWayResponse,
} from '../types/api.ts'
import type { IndicatorsResponse } from '../types/market.ts'
import type {
  FinancingRequest,
  FinancingResponse,
  GoalRequest,
  GoalResponse,
  InvoiceOptions,
  InvoiceResponse,
} from '../types/pf.ts'

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
const TIMEOUT_MS = 90_000 // cobre o cold start do Render

export type ApiErrorKind = 'timeout' | 'network' | 'unavailable' | 'rejected' | 'invalid'

/** Erro com mensagem pronta para a interface, sem detalhes internos. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status: number | null
  readonly code: string | null
  readonly fields: string[]

  constructor(
    kind: ApiErrorKind,
    message: string,
    status: number | null = null,
    code: string | null = null,
    fields: string[] = [],
  ) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.code = code
    this.fields = fields
  }
}

const FILE_TYPES = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

async function request<T>(
  path: string,
  init: RequestInit,
  signal?: AbortSignal,
  expect: 'json' | 'pdf' | 'xlsx' = 'json',
): Promise<T> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  let response: Response
  let body: unknown

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
    const type = response.headers.get('content-type') ?? ''
    if (expect !== 'json' && type.startsWith(FILE_TYPES[expect])) {
      body = await response.blob()
    } else {
      // Erros vêm em JSON mesmo nas rotas de PDF.
      const text = await response.text()
      try {
        body = JSON.parse(text)
      } catch {
        body = null
      }
    }
  } catch (error) {
    if (signal?.aborted) throw error // cancelado por quem chamou
    if (timeout.aborted) {
      throw new ApiError('timeout', 'A API demorou demais para responder. Tente novamente.')
    }
    throw new ApiError('network', 'Não foi possível conectar à API. Verifique sua conexão.')
  }

  if ([502, 503, 504].includes(response.status)) {
    throw new ApiError(
      'unavailable',
      'A API está indisponível no momento. Após um período parada, ela leva cerca de um minuto para voltar.',
      response.status,
    )
  }

  if (!response.ok) {
    // A API devolve mensagens em português no campo error.message.
    const detail = (body as ErrorResponse | null)?.error
    throw new ApiError(
      'rejected',
      detail?.message ?? 'A API não conseguiu processar o pedido.',
      response.status,
      detail?.code ?? null,
      detail?.details?.flatMap((item) => (item.field ? [item.field] : [])) ?? [],
    )
  }

  if (body === null || typeof body !== 'object' || (expect !== 'json' && !(body instanceof Blob))) {
    throw new ApiError('invalid', 'A API devolveu uma resposta inesperada.', response.status)
  }
  return body as T
}

function postJson<T>(path: string, body: object, signal?: AbortSignal, expect?: 'pdf') {
  const headers = { 'Content-Type': 'application/json' }
  return request<T>(path, { method: 'POST', headers, body: JSON.stringify(body) }, signal, expect)
}

/** Monta o multipart. O boundary é definido pelo navegador: não informar Content-Type. */
function form(fields: Record<string, string | number | File | null | undefined>): FormData {
  const data = new FormData()
  for (const [name, value] of Object.entries(fields)) {
    if (value === null || value === undefined || value === '') continue
    data.append(name, value instanceof File ? value : String(value))
  }
  return data
}

function post<T>(path: string, body: FormData, signal?: AbortSignal, expect?: 'pdf' | 'xlsx') {
  return request<T>(path, { method: 'POST', body }, signal, expect)
}

/** A rota da fatura recebe vários arquivos no mesmo campo. */
function invoiceForm(files: File[], options: InvoiceOptions): FormData {
  const data = form(options)
  for (const file of files) data.append('files', file)
  return data
}

export type CsvOptions = {
  date_column?: string
  amount_column?: string
  description_column?: string
  document_column?: string
  counterparty_column?: string
  delimiter?: ';' | ',' | '|' | 'tab'
  decimal_format?: 'br' | 'en'
  date_format?: 'iso' | 'dmy' | 'mdy'
  encoding?: 'utf-8' | 'cp1252'
}

export type ReconciliationOptions = CsvOptions & {
  window_days?: number
  ledger_sign?: 'same' | 'inverted'
}

export type JournalOptions = CsvOptions & {
  account_column?: string
  seed?: number
  sample_size?: number
  outlier_threshold?: string
  round_multiple?: string
  concentration_threshold?: string
}

export type ThreeWayOptions = CsvOptions & {
  due_date_column?: string
  tax_id_column?: string
  window_days?: number
}

export const api = {
  learningGuide: (signal?: AbortSignal) =>
    request<Blob>('/api/v1/educacao/guia-pdf', { method: 'GET' }, signal, 'pdf'),

  indicators: (signal?: AbortSignal) =>
    request<IndicatorsResponse>('/api/v1/market/indicators', { method: 'GET' }, signal),


  financing: (body: FinancingRequest, signal?: AbortSignal) =>
    postJson<FinancingResponse>('/api/v1/pf/financiamento', body, signal),

  financingPdf: (body: FinancingRequest, signal?: AbortSignal) =>
    postJson<Blob>('/api/v1/pf/financiamento/pdf', body, signal, 'pdf'),

  goals: (body: GoalRequest, signal?: AbortSignal) =>
    postJson<GoalResponse>('/api/v1/pf/metas', body, signal),

  goalsPdf: (body: GoalRequest, signal?: AbortSignal) =>
    postJson<Blob>('/api/v1/pf/metas/pdf', body, signal, 'pdf'),

  invoice: (files: File[], options: InvoiceOptions, signal?: AbortSignal) =>
    post<InvoiceResponse>('/api/v1/pf/fatura', invoiceForm(files, options), signal),

  invoicePdf: (files: File[], options: InvoiceOptions, signal?: AbortSignal) =>
    post<Blob>('/api/v1/pf/fatura/pdf', invoiceForm(files, options), signal, 'pdf'),

  invoiceExcel: (files: File[], options: InvoiceOptions, signal?: AbortSignal) =>
    post<Blob>('/api/v1/pf/fatura/excel', invoiceForm(files, options), signal, 'xlsx'),

  analyzeNFe: (file: File, signal?: AbortSignal) =>
    post<NFeAnalysisResponse>('/api/v1/fiscal/nfe/analyze', form({ file }), signal),

  checkRtc: (file: File, referenceDate?: string, signal?: AbortSignal) =>
    post<RTCCheckResponse>(
      '/api/v1/rtc/check',
      form({ file, reference_date: referenceDate }),
      signal,
    ),

  reconcile: (
    ofx: File,
    csv: File,
    options: ReconciliationOptions = {},
    signal?: AbortSignal,
  ) =>
    post<ReconciliationResponse>(
      '/api/v1/reconciliation/ofx-csv',
      form({ ...options, ofx_file: ofx, csv_file: csv }),
      signal,
    ),

  analyzeJournal: (file: File, options: JournalOptions = {}, signal?: AbortSignal) =>
    post<JournalAnalysisResponse>(
      '/api/v1/audit/journal-anomalies',
      form({ ...options, file }),
      signal,
    ),

  // A API exige pelo menos dois dos três arquivos.
  threeWayMatch: (
    files: { xml?: File; csv?: File; ofx?: File },
    options: ThreeWayOptions = {},
    signal?: AbortSignal,
  ) =>
    post<ThreeWayResponse>(
      '/api/v1/ap/three-way-match',
      form({ ...options, xml_file: files.xml, csv_file: files.csv, ofx_file: files.ofx }),
      signal,
    ),
}
