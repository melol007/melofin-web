import type { MouseEvent } from 'react'
import { MarketTicker } from '../components/MarketTicker.tsx'
import styles from './Home.module.css'

const TOOLS = [
  {
    path: '/fiscal',
    ready: true,
    name: 'Fiscal XML Inspector',
    input: 'XML ou ZIP',
    text: 'Resumo do documento, tabela de itens e achados por severidade em NF-e.',
  },
  {
    path: '/rtc',
    ready: true,
    name: 'RTC Readiness',
    input: 'XML',
    text: 'Campos IBS, CBS e IS, regras aplicadas com fonte e itens para revisão humana.',
  },
  {
    path: '/conciliacao',
    ready: true,
    name: 'Conciliação OFX + CSV',
    input: 'OFX e CSV',
    text: 'Cruzamento de extrato e planilha, com totais, conciliados e exceções.',
  },
  {
    path: '/auditoria',
    ready: true,
    name: 'Audit Lens',
    input: 'CSV',
    text: 'Amostra reproduzível por seed, testes estatísticos e exportação do workpaper.',
  },
  {
    path: '/ap-match',
    ready: true,
    name: 'AP Three-Way Match',
    input: 'XML, CSV e OFX',
    text: 'Compra, contas a pagar e extrato comparados, com divergências e status.',
  },
]

const FLOW = [
  { title: 'Arquivo', text: 'Você envia XML, CSV ou OFX para a API.' },
  { title: 'Análise', text: 'A API lê o conteúdo e aplica as regras do módulo.' },
  { title: 'Exceções', text: 'O que pede atenção aparece separado, para revisão humana.' },
  { title: 'Exportação', text: 'Os resultados permitidos saem em CSV, gerado no navegador.' },
]

const STACK = ['Python', 'FastAPI', 'React', 'TypeScript', 'Vite']

type Props = { onNavigate: (path: string) => void }

export function Home({ onNavigate }: Props) {
  function go(event: MouseEvent<HTMLAnchorElement>, path: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate(path)
  }

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <p className={styles.eyebrow}>MeloFin Tech</p>
        <h1>Um laboratório de ferramentas para finanças e fiscal brasileiro.</h1>
        <p className={styles.lead}>
          Experimentos de controladoria, FP&amp;A, auditoria e TaxTech, com código aberto e API
          documentada.
        </p>
        <p className={styles.actions}>
          <a className={styles.primary} href="#ferramentas">
            Ver ferramentas
          </a>
          <a href="https://api.melofin.tech/docs" target="_blank" rel="noreferrer">
            Documentação da API
          </a>
        </p>
      </section>

      <MarketTicker />

      <section id="ferramentas" aria-labelledby="titulo-ferramentas">
        <h2 id="titulo-ferramentas">Ferramentas</h2>
        <ul className={styles.tools}>
          {TOOLS.map((tool) => (
            <li key={tool.path} className={styles.card}>
              <p className={styles.input}>{tool.input}</p>
              <h3>
                <a href={tool.path} onClick={(event) => go(event, tool.path)}>
                  {tool.name}
                </a>
              </h3>
              <p>{tool.text}</p>
              <span className={tool.ready ? styles.ready : styles.status}>
                {tool.ready ? 'Disponível' : 'Em desenvolvimento'}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="titulo-fluxo">
        <h2 id="titulo-fluxo">Do arquivo à exportação</h2>
        <ol className={styles.flow}>
          {FLOW.map((step, index) => (
            <li key={step.title}>
              <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="titulo-stack">
        <h2 id="titulo-stack">Stack técnica</h2>
        <ul className={styles.stack}>
          {STACK.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p>
          Código no GitHub:{' '}
          <a href="https://github.com/melol007/melofin-api" target="_blank" rel="noreferrer">
            melofin-api
          </a>{' '}
          e{' '}
          <a href="https://github.com/melol007/melofin-web" target="_blank" rel="noreferrer">
            melofin-web
          </a>
          .
        </p>
      </section>

      <aside className={styles.notice} aria-labelledby="titulo-aviso">
        <h2 id="titulo-aviso">Limites das análises</h2>
        <p>
          Este é um projeto educacional e de portfólio. Os resultados não são parecer fiscal,
          contábil ou de auditoria, não consultam a SEFAZ e precisam de revisão profissional. Use
          de preferência arquivos fictícios ou anonimizados.
        </p>
      </aside>
    </div>
  )
}
