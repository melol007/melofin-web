import { useEffect, useState } from 'react'
import { AppShell } from './components/AppShell.tsx'
import { Breadcrumbs } from './components/Breadcrumbs.tsx'
import { LinkedInToast } from './components/LinkedInToast.tsx'
import { AuditLens } from './pages/AuditLens.tsx'
import { Financing } from './pages/Financing.tsx'
import { FiscalXml } from './pages/FiscalXml.tsx'
import { Goals } from './pages/Goals.tsx'
import { Home } from './pages/Home.tsx'
import { Institutional } from './pages/Institutional.tsx'
import { Invoice } from './pages/Invoice.tsx'
import { Learn } from './pages/Learn.tsx'
import { Market } from './pages/Market.tsx'
import type { InstitutionalPath } from './pages/Institutional.tsx'
import { Reconciliation } from './pages/Reconciliation.tsx'
import { RtcReadiness } from './pages/RtcReadiness.tsx'
import { SegmentHome } from './pages/SegmentHome.tsx'
import { ThreeWayMatch } from './pages/ThreeWayMatch.tsx'
import { SEGMENTS, segmentOf } from './lib/segments.ts'

const PAGES: Record<string, { title: string; summary: string }> = {
  '/': {
    title: 'MeloFin Tech',
    summary: 'Laboratório de ferramentas de finanças, controladoria, auditoria e TaxTech.',
  },
  '/pf/metas': {
    title: 'Planejador de metas',
    summary: 'Poupança, CDB e Tesouro Selic, com evolução do saldo e relatório em PDF.',
  },
  '/pf/fatura': {
    title: 'Raio-X da fatura',
    summary: 'Categorias, recorrências e orçamento de faturas em CSV, OFX ou PDF.',
  },
  '/fiscal': {
    title: 'Fiscal XML Inspector',
    summary: 'Análise de NF-e em XML ou ZIP, com itens e achados por severidade.',
  },
  '/rtc': {
    title: 'RTC Readiness',
    summary: 'Leitura de campos IBS, CBS e IS, com regras aplicadas e itens para revisão humana.',
  },
  '/conciliacao': {
    title: 'Conciliação OFX + CSV',
    summary: 'Cruzamento de extrato bancário com planilha, com conciliados e exceções.',
  },
  '/auditoria': {
    title: 'Audit Lens',
    summary: 'Amostragem e testes estatísticos sobre lançamentos em CSV.',
  },
  '/ap-match': {
    title: 'AP Three-Way Match',
    summary: 'Relação entre XML de compra, contas a pagar e extrato bancário.',
  },
  '/pf': { title: 'Pessoa Física', summary: '' },
  '/pf/financiamento': {
    title: 'Simulador de financiamento',
    summary: 'Comparação entre SAC e Price, com saldo devedor e relatório em PDF.',
  },
  '/pj': { title: 'Pessoa Jurídica', summary: '' },
  '/mercado': { title: 'Mercado', summary: 'Câmbio, criptomoedas e indicadores.' },
  '/aprender': { title: 'Aprenda a Investir', summary: '' },
  '/sobre': { title: 'Sobre', summary: '' },
  '/privacidade': { title: 'Privacidade', summary: '' },
  '/documentacao': { title: 'Documentação', summary: '' },
  '/avisos': { title: 'Avisos e limitações', summary: '' },
}

const INSTITUTIONAL = ['/sobre', '/privacidade', '/documentacao', '/avisos'] as const

function isInstitutional(path: string): path is InstitutionalPath {
  return (INSTITUTIONAL as readonly string[]).includes(path)
}

/** Caminho atual, sincronizado com o histórico do navegador (voltar e avançar). */
function usePath() {
  const read = () => window.location.pathname.replace(/\/+$/, '') || '/'
  const [path, setPath] = useState(read)

  useEffect(() => {
    const sync = () => setPath(read())
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  function navigate(next: string) {
    if (next !== window.location.pathname) window.history.pushState(null, '', next)
    setPath(next)
  }

  return [path, navigate] as const
}

export default function App() {
  const [path, navigate] = usePath()
  const [usedTool, setUsedTool] = useState(false)
  const page = Object.hasOwn(PAGES, path) ? PAGES[path] : undefined
  const title = page?.title ?? 'Página não encontrada'

  const segment = segmentOf(path)
  const hub = SEGMENTS.find((item) => item.path === path)
  const trail = [
    { path: '/', label: 'Início' },
    ...(segment && !hub ? [{ path: segment.path, label: segment.name }] : []),
    { path, label: title },
  ]

  useEffect(() => {
    document.title = path === '/' ? 'MeloFin Tech' : `${title} · MeloFin Tech`
  }, [path, title])

  return (
    <AppShell pathname={path} onNavigate={navigate}>
      {/* A key recria o contêiner a cada rota e reinicia a animação. */}
      <div key={path} className="page-enter">
        {path !== '/' && page && <Breadcrumbs trail={trail} onNavigate={navigate} />}
        {path === '/' ? (
          <Home onNavigate={navigate} />
        ) : path === '/mercado' ? (
          <Market onNavigate={navigate} />
        ) : path === '/aprender' ? (
          <Learn onNavigate={navigate} />
        ) : hub ? (
          <SegmentHome segment={hub} onNavigate={navigate} />
        ) : path === '/pf/financiamento' ? (
          <Financing onUsed={() => setUsedTool(true)} />
        ) : path === '/pf/metas' ? (
          <Goals onUsed={() => setUsedTool(true)} />
        ) : path === '/pf/fatura' ? (
          <Invoice onUsed={() => setUsedTool(true)} />
        ) : path === '/fiscal' ? (
          <FiscalXml onUsed={() => setUsedTool(true)} />
        ) : path === '/rtc' ? (
          <RtcReadiness onUsed={() => setUsedTool(true)} />
        ) : path === '/conciliacao' ? (
          <Reconciliation onUsed={() => setUsedTool(true)} />
        ) : path === '/auditoria' ? (
          <AuditLens onUsed={() => setUsedTool(true)} />
        ) : path === '/ap-match' ? (
          <ThreeWayMatch onUsed={() => setUsedTool(true)} />
        ) : isInstitutional(path) ? (
          <Institutional path={path} />
        ) : (
          <>
            <h1>{title}</h1>
            <p>O endereço informado não existe. Use o menu para continuar.</p>
          </>
        )}
      </div>
      <LinkedInToast engaged={usedTool} />
    </AppShell>
  )
}
