import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { FileDropzone } from '../components/FileDropzone.tsx'
import { DataTable, SeverityBadge, SummaryCards } from '../components/Results.tsx'
import { EmptyState, UploadStatus } from '../components/UploadStatus.tsx'
import type { Status } from '../components/UploadStatus.tsx'
import { api, ApiError } from '../lib/apiClient.ts'
import { downloadCsv } from '../lib/csv.ts'
import type { DocumentResult, FiscalFinding, NFeAnalysisResponse } from '../types/api.ts'

const FINDINGS: Record<string, string> = {
  item_amount_mismatch: 'Valor do item difere de quantidade × preço unitário',
  total_mismatch: 'Total declarado difere da soma dos itens',
  duplicated_item_number: 'Número de item repetido',
  duplicated_access_key: 'Chave de acesso repetida no lote',
  duplicated_document_number: 'Número de documento repetido no lote',
  missing_field: 'Campo ausente',
  invalid_value: 'Valor inválido',
  duplicated_element: 'Elemento repetido',
}

const ENVIRONMENTS: Record<string, string> = { '1': 'Produção', '2': 'Homologação' }

const decimal = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 10,
})

// A string vai direto ao formatador para não perder precisão na conversão para float.
const amount = (value: string | null) =>
  value === null ? '' : decimal.format(value as `${number}`)

const money = (value: string | null) => (value === null ? '—' : `R$ ${amount(value)}`)

// Usa a data escrita no documento, sem converter para o fuso de quem lê.
const date = (iso: string | null) =>
  iso === null ? '—' : iso.slice(0, 10).split('-').reverse().join('/')

const describe = (code: string) => (Object.hasOwn(FINDINGS, code) ? FINDINGS[code] : code)

type Point = {
  document: string
  severity: string
  code: string
  path: string
  expected: string | null
  found: string | null
}

const documentName = (doc: DocumentResult) =>
  doc.number ? `NF ${doc.number}` : `Arquivo ${doc.index + 1}`

function collectPoints(result: NFeAnalysisResponse): Point[] {
  const fromFinding = (document: string, finding: FiscalFinding): Point => ({
    document,
    severity: finding.severity,
    code: finding.code,
    path: finding.path,
    expected: finding.expected,
    found: finding.found,
  })

  const perDocument = result.documents.flatMap((doc) => [
    ...doc.findings.map((finding) => fromFinding(documentName(doc), finding)),
    ...doc.issues.map((issue) => ({
      document: documentName(doc),
      severity: 'Problema de leitura',
      code: issue.code,
      path: issue.path,
      expected: null,
      found: null,
    })),
  ])
  const perBatch = result.batch_findings.map((finding) =>
    fromFinding(
      finding.documents.map((index) => `Arquivo ${index + 1}`).join(', ') || 'Lote',
      finding,
    ),
  )
  return [...perDocument, ...perBatch]
}

function exportPoints(points: Point[]) {
  downloadCsv(
    'melofin-achados-fiscais.csv',
    ['Documento', 'Severidade', 'Descrição', 'Campo', 'Esperado', 'Encontrado'],
    points.map((point) => [
      point.document,
      point.severity === 'human_review_required' ? 'Revisão humana' : point.severity,
      describe(point.code),
      point.path,
      amount(point.expected),
      amount(point.found),
    ]),
  )
}

function Result({ result }: { result: NFeAnalysisResponse }) {
  const points = collectPoints(result)
  const { summary } = result

  return (
    <div style={{ display: 'grid', gap: 'var(--space-8)', gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <SummaryCards
        items={[
          { label: 'Recebidos', value: summary.received },
          { label: 'Lidos', value: summary.parsed },
          { label: 'Rejeitados', value: summary.rejected },
          { label: 'Problemas de leitura', value: summary.issues },
          { label: 'Achados', value: summary.findings },
        ]}
      />

      <DataTable
        caption="Documentos"
        rows={result.documents}
        columns={[
          { header: 'Documento', cell: documentName },
          {
            header: 'Situação',
            cell: (doc) =>
              doc.status === 'parsed' ? 'Lido' : `Rejeitado (${doc.error_code ?? 'sem código'})`,
          },
          { header: 'Modelo / série', cell: (doc) => `${doc.model ?? '—'} / ${doc.series ?? '—'}` },
          { header: 'Emissão', cell: (doc) => date(doc.issued_at) },
          {
            header: 'Ambiente',
            cell: (doc) => ENVIRONMENTS[doc.environment ?? ''] ?? '—',
          },
          { header: 'Itens', cell: (doc) => doc.item_count ?? '—', numeric: true },
          { header: 'Valor total', cell: (doc) => money(doc.invoice_total), numeric: true },
        ]}
      />

      <DataTable
        caption="Pontos de atenção"
        empty="Nenhum ponto de atenção nas conferências realizadas."
        rows={points}
        columns={[
          { header: 'Documento', cell: (point) => point.document },
          { header: 'Severidade', cell: (point) => <SeverityBadge severity={point.severity} /> },
          { header: 'Descrição', cell: (point) => describe(point.code) },
          { header: 'Campo', cell: (point) => <code>{point.path}</code> },
          { header: 'Esperado', cell: (point) => amount(point.expected) || '—', numeric: true },
          { header: 'Encontrado', cell: (point) => amount(point.found) || '—', numeric: true },
        ]}
      />

      {result.documents.some((doc) => doc.truncated) && (
        <p>A API limitou a quantidade de apontamentos de pelo menos um documento.</p>
      )}

      <p>
        <button type="button" disabled={points.length === 0} onClick={() => exportPoints(points)}>
          Exportar pontos de atenção (CSV)
        </button>
      </p>

      <section aria-labelledby="limites">
        <h2 id="limites">Limites desta análise</h2>
        <ul>
          {result.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
          <li>A API informa a quantidade de itens, mas não devolve o detalhe de cada um.</li>
        </ul>
      </section>
    </div>
  )
}

export function FiscalXml({ onUsed }: { onUsed?: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [result, setResult] = useState<NFeAnalysisResponse | null>(null)
  const [error, setError] = useState('')
  const pending = useRef<AbortController | null>(null)

  // Sair da página cancela o envio; arquivo e resultado somem com o componente.
  useEffect(() => () => pending.current?.abort(), [])

  function select(next: File | null) {
    pending.current?.abort()
    setFile(next)
    setResult(null)
    setError('')
    setStatus('idle')
  }

  async function analyze() {
    if (!file) return
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    setStatus('processing')
    setResult(null)
    try {
      const response = await api.analyzeNFe(file, controller.signal)
      if (controller.signal.aborted) return
      setResult(response)
      setStatus('success')
      onUsed?.()
    } catch (failure) {
      if (controller.signal.aborted) return
      // O arquivo continua selecionado para nova tentativa.
      setError(failure instanceof ApiError ? failure.message : 'Ocorreu um erro inesperado.')
      setStatus('error')
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void analyze()
  }

  return (
    <>
      <h1>Fiscal XML Inspector</h1>
      <p>
        Envie uma NF-e ou NFC-e em XML, ou um ZIP com vários XMLs. O arquivo é processado
        temporariamente pela API. Prefira dados fictícios ou anonimizados.
      </p>
      <form onSubmit={submit}>
        <FileDropzone label="XML ou ZIP" accept={['.xml', '.zip']} file={file} onSelect={select} />
        <p>
          <button type="submit" disabled={!file || status === 'processing'}>
            Analisar
          </button>{' '}
          <button type="button" disabled={!file} onClick={() => select(null)}>
            Limpar
          </button>
        </p>
      </form>
      <UploadStatus status={status} error={error} onRetry={() => void analyze()} />
      {result && <Result result={result} />}
      {status === 'idle' && (
        <EmptyState title="Nenhum resultado ainda">
          Escolha um arquivo e clique em Analisar.
        </EmptyState>
      )}
    </>
  )
}
