import { useEffect, useState } from 'react'
import type { MouseEvent } from 'react'
import { MarketTicker } from '../components/MarketTicker.tsx'
import styles from './Home.module.css'

const TOOLS = [
  {
    path: '/fiscal',
    name: 'Fiscal XML Inspector',
    icon: 'M6 3h8l4 4v14H6zM14 3v4h4M9 13l-2 2 2 2M15 13l2 2-2 2',
    inputs: ['XML', 'ZIP'],
    outputs: ['Resumo', 'Achados', 'CSV'],
    text: 'Resumo do documento e achados que pedem revisão humana em NF-e.',
  },
  {
    path: '/rtc',
    name: 'RTC Readiness',
    icon: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
    inputs: ['XML'],
    outputs: ['Alertas', 'Fonte da regra', 'CSV'],
    text: 'Presença do grupo IBSCBS, regra aplicada com fonte e itens para revisão humana.',
  },
  {
    path: '/conciliacao',
    name: 'Conciliação OFX + CSV',
    icon: 'M4 8h13l-3-3M20 16H7l3 3',
    inputs: ['OFX', 'CSV'],
    outputs: ['Conciliados', 'Exceções', 'CSV'],
    text: 'Cruzamento de extrato e planilha, com totais, conciliados e exceções.',
  },
  {
    path: '/auditoria',
    name: 'Audit Lens',
    icon: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5M8 12v-2M11 12V8M14 12v-1',
    inputs: ['CSV'],
    outputs: ['Sinais', 'Amostra', 'Workpaper'],
    text: 'Amostra reproduzível por seed, testes estatísticos e exportação do workpaper.',
  },
  {
    path: '/ap-match',
    name: 'AP Three-Way Match',
    icon: 'M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5',
    inputs: ['XML', 'CSV', 'OFX'],
    outputs: ['Status', 'Divergências', 'CSV'],
    text: 'Compra, contas a pagar e extrato comparados, com divergências e status.',
  },
]

// Exemplos ilustrativos, com dados fictícios, no formato que as ferramentas devolvem.
const PREVIEWS = [
  {
    tab: 'Auditoria',
    file: 'lancamentos-ficticios.csv',
    summary: '15 linhas analisadas · 1 rejeitada',
    rows: [
      { tone: 'danger', badge: 'Revisar', title: 'Lançamentos idênticos', detail: 'Linhas 15 e 16' },
      { tone: 'warning', badge: 'Atípico', title: 'Valor muito acima da mediana', detail: 'Linha 14' },
      { tone: 'info', badge: 'Sinal', title: 'Lançamento em fim de semana', detail: '4 linhas' },
    ],
  },
  {
    tab: 'Fiscal / RTC',
    file: 'nfe-ficticia.xml',
    summary: 'NF-e 123 · data de referência 01/12/2026',
    rows: [
      { tone: 'warning', badge: 'Revisão humana', title: 'Grupo IBSCBS ausente', detail: 'Item 1' },
      { tone: 'info', badge: 'Fonte', title: 'Regra versionada', detail: 'NT 2025.002-RTC' },
    ],
  },
  {
    tab: 'AP Match',
    file: 'nota.xml + contas.csv + extrato.ofx',
    summary: '1 nota · 2 títulos · 2 exceções',
    rows: [
      { tone: 'ok', badge: 'Pago', title: 'NF 123 confere com o título', detail: 'R$ 150,00' },
      { tone: 'warning', badge: 'Sem nota', title: 'Título sem XML', detail: 'CSV linha 3' },
      { tone: 'danger', badge: 'Sem título', title: 'Pagamento não relacionado', detail: 'R$ 33,00' },
    ],
  },
]

const URL_HEALTH = `${import.meta.env.VITE_API_BASE_URL ?? ''}/healthz`

/** "online" só aparece depois que a API responde de fato. */
function useApiStatus() {
  const [status, setStatus] = useState<'verificando' | 'online' | 'indisponível'>('verificando')

  useEffect(() => {
    const controller = new AbortController()
    fetch(URL_HEALTH, {
      // 75 s cobre o cold start do Render
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(75_000)]),
    })
      .then((response) => setStatus(response.ok ? 'online' : 'indisponível'))
      .catch(() => {
        if (!controller.signal.aborted) setStatus('indisponível')
      })
    return () => controller.abort()
  }, [])

  return status
}

function Preview() {
  const api = useApiStatus()
  const [active, setActive] = useState(0)
  const preview = PREVIEWS[active]

  return (
    <div className={styles.previewWrap}>
      <div className={styles.preview}>
        <div className={styles.windowBar}>
          <span className={styles.dots} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className={styles.host}>
            {api === 'online' && <span className={styles.pulse} aria-hidden="true" />}
            api.melofin.tech · {api}
          </span>
        </div>
        <div className={styles.previewHead}>
          <span>Exemplo de triagem</span>
          <span className={styles.fake}>Dados fictícios</span>
        </div>
        <div className={styles.tabs} role="group" aria-label="Escolher exemplo">
          {PREVIEWS.map((item, index) => (
            <button
              key={item.tab}
              type="button"
              aria-pressed={index === active}
              onClick={() => setActive(index)}
            >
              {item.tab}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <p className={styles.file}>{preview.file}</p>
          <p className={styles.summary}>{preview.summary}</p>
          <ul>
            {preview.rows.map((row) => (
              <li key={row.title}>
                <span className={`${styles.badge} ${styles[row.tone]}`}>{row.badge}</span>
                <strong>{row.title}</strong>
                <small>{row.detail}</small>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

const FLOW = [
  { title: 'Arquivo', text: 'Você envia XML, CSV ou OFX para a API.' },
  { title: 'Análise', text: 'A API lê o conteúdo e aplica as regras do módulo.' },
  { title: 'Exceções', text: 'O que pede atenção aparece separado, para revisão humana.' },
  { title: 'Exportação', text: 'Os resultados permitidos saem em CSV, gerado no navegador.' },
]

const STACK = ['Python', 'FastAPI', 'React', 'TypeScript', 'Vite']

const API_STEPS = [
  { title: 'Recebe em memória', text: 'O arquivo fiscal ou financeiro é lido e descartado depois da resposta, sem gravação em disco.' },
  { title: 'Confere com Decimal', text: 'Contas e regras usam Decimal, sem erro de arredondamento de ponto flutuante.' },
  { title: 'Mascara o que é sensível', text: 'A chave de acesso volta mascarada; conciliação e auditoria apontam linhas, não nomes.' },
  { title: 'Devolve JSON', text: 'Um diagnóstico estruturado, com os itens que precisam de revisão humana.' },
]

// Trecho de uma resposta real de /api/v1/fiscal/nfe/analyze para uma nota fictícia.
const SAMPLE_RESPONSE = `{
  "summary": { "parsed": 1, "issues": 1, "findings": 2 },
  "documents": [{
    "number": "123",
    "masked_access_key": "11****…****1111",
    "findings": [{
      "code": "total_mismatch",
      "path": "total/ICMSTot/vProd",
      "severity": "human_review_required",
      "expected": "36.00",
      "found": "40.00"
    }]
  }],
  "sefaz_authorization": "not_checked"
}`

const SKILLS_URL = 'https://github.com/melol007/melofin-skills'

const SKILLS = [
  {
    name: 'melofin-auditor',
    badge: 'Auditoria e Fiscal',
    icon: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
    text: 'Conecta o Claude à api.melofin.tech para triagem fiscal e conciliações, e organiza o resultado em um workpaper de revisão.',
    features: ['NF-e, IBS/CBS, OFX e razão', 'Pede autorização antes de enviar arquivos', 'Achados com critério, condição e causa'],
    command: '/melofin-auditor',
    example: 'Concilie extrato.ofx com razao.csv',
  },
  {
    name: 'melofin-tax-tutor',
    badge: 'Treinador Tributário',
    icon: 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6',
    text: 'Treino prático de Reforma Tributária (LC 214/2025) e contabilidade tributária, com a linha do tempo de 2026 a 2033.',
    features: ['Casos de empresa com memória de cálculo', 'Lançamentos a débito e crédito', 'Simulados e flashcards'],
    command: '/melofin-tax-tutor',
    example: 'Simulado de 5 questões sobre CTN',
  },
  {
    name: 'melofin-irpf',
    badge: 'Imposto de Renda PF',
    icon: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-7 8-7s8 3 8 7',
    text: 'Ajuda a pessoa física a saber se precisa declarar, se vai pagar ou receber e qual modelo compensa. Educacional: não substitui contador.',
    features: ['Estimativa com fontes oficiais', 'Primeira declaração passo a passo', 'Não pede CPF, senha ou dados bancários'],
    command: '/melofin-irpf',
    example: 'Vou pagar ou receber este ano?',
  },
  {
    name: 'melofin-pf-advisor',
    badge: 'Finanças Pessoais',
    icon: 'M3 6h18v12H3zM3 10h18M7 15h4',
    text: 'Organiza a fatura do cartão, compara financiamento SAC e Price e planeja metas. Os cálculos vêm da API e não são recomendação financeira.',
    features: ['Fatura por categoria e renda', 'SAC x Price com amortização', 'Pede autorização antes de enviar dados'],
    command: '/melofin-pf-advisor',
    example: 'Analise minha fatura em CSV',
  },
  {
    name: 'melofin-market-brief',
    badge: 'Panorama de Mercado',
    icon: 'M3 3v18h18M7 15l4-5 3 3 5-7',
    text: 'Resume indicadores, ações, moedas e cripto informando fonte, data de referência e se o dado é real ou de demonstração.',
    features: ['Selic, CDI, IPCA e TR', 'Não chama dado atrasado de tempo real', 'Sem recomendação de compra ou venda'],
    command: '/melofin-market-brief',
    example: 'Qual o CDI e o IPCA em 12 meses?',
  },
  {
    name: 'melofin-invest-tutor',
    badge: 'Educação em Investimentos',
    icon: 'M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2zM4 19a2 2 0 0 1 2-2h13',
    text: 'Ensina investimentos do zero, com exercícios comentados e o guia em PDF. Conteúdo educacional, não é recomendação.',
    features: ['Selic, CDI, inflação e juro real', 'IR, IOF, CVM, B3 e FGC', 'Simulações didáticas'],
    command: '/melofin-invest-tutor',
    example: 'Explique juro real com um exercício',
  },
]

type Props = { onNavigate: (path: string) => void }

export function Home({ onNavigate }: Props) {
  function go(event: MouseEvent<HTMLAnchorElement>, path: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate(path)
  }

  return (
    <div className={styles.page}>
      <MarketTicker onNavigate={onNavigate} />

      <section className={styles.hero}>
        <div>
          <p className={styles.status}>
            <span className={styles.pulse} aria-hidden="true" /> 8 ferramentas disponíveis · projeto educacional
          </p>
          <h1>
            Um laboratório de ferramentas para{' '}
            <span className={styles.highlight}>finanças e fiscal brasileiro</span>.
          </h1>
          <p className={styles.lead}>
            Experimentos de controladoria, FP&amp;A, auditoria e TaxTech, com código aberto e API
            documentada.
          </p>
          <p className={styles.actions}>
            <a className={styles.primary} href="#ferramentas">
              Ver ferramentas
            </a>
            <a
              className={styles.secondary}
              href="https://api.melofin.tech/docs"
              target="_blank"
              rel="noreferrer"
            >
              Documentação da API
            </a>
          </p>
        </div>
        <Preview />
      </section>

      <section id="ferramentas" aria-labelledby="titulo-ferramentas">
        <h2 id="titulo-ferramentas">Ferramentas PJ</h2>
        <p>
          Há também ferramentas para{' '}
          <a href="/pf" onClick={(event) => go(event, '/pf')}>
            Pessoa Física
          </a>{' '}
          e uma área de{' '}
          <a href="/mercado" onClick={(event) => go(event, '/mercado')}>
            Mercado
          </a>
          .
        </p>
        <ul className={styles.tools}>
          {TOOLS.map((tool) => (
            <li key={tool.path} className={styles.card}>
              <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
                <path d={tool.icon} />
              </svg>
              <h3>
                <a href={tool.path} onClick={(event) => go(event, tool.path)}>
                  {tool.name}
                </a>
              </h3>
              <span className={styles.arrow} aria-hidden="true">
                →
              </span>
              <p>{tool.text}</p>
              <dl className={styles.io}>
                <dt>Entra</dt>
                {tool.inputs.map((item) => (
                  <dd key={item}>{item}</dd>
                ))}
              </dl>
              <dl className={`${styles.io} ${styles.out}`}>
                <dt>Sai</dt>
                {tool.outputs.map((item) => (
                  <dd key={item}>{item}</dd>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </section>

      <section id="claude-skills" aria-labelledby="titulo-skills">
        <h2 id="titulo-skills">Claude Skills da MeloFin Tech</h2>
        <p className={styles.skillsLead}>
          Skills são pacotes de instruções e referências que ensinam o Claude a executar uma tarefa
          sempre do mesmo jeito. Instale a pasta no Claude Code ou envie no Claude.ai e chame pelo
          nome.
        </p>
        <ul className={styles.skillCards}>
          {SKILLS.map((skill) => (
            <li key={skill.name} className={styles.skillCard}>
              <div className={styles.skillHead}>
                <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
                  <path d={skill.icon} />
                </svg>
                <span className={styles.skillBadge}>{skill.badge}</span>
              </div>
              <h3>{skill.name}</h3>
              <p>{skill.text}</p>
              <ul className={styles.skillFeatures}>
                {skill.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <pre className={styles.command}>
                <code>
                  <b>{skill.command}</b> {skill.example}
                </code>
              </pre>
            </li>
          ))}
        </ul>
        <p className={styles.actions}>
          <a
            className={styles.primary}
            href={SKILLS_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Acessar e baixar no GitHub
          </a>
        </p>
      </section>

      <section aria-labelledby="titulo-api">
        <h2 id="titulo-api">API REST &amp; Claude Skills</h2>
        <div className={styles.api}>
          <div>
            <p className={styles.apiLead}>
              A <code>melofin-api</code> é o motor por trás das ferramentas. Ela faz triagem: não
              consulta a SEFAZ nem substitui a revisão profissional.
            </p>
            <ol className={styles.apiSteps}>
              {API_STEPS.map((step) => (
                <li key={step.title}>
                  <strong>{step.title}</strong>
                  <span>{step.text}</span>
                </li>
              ))}
            </ol>
            <p className={styles.actions}>
              <a
                className={styles.primary}
                href="https://api.melofin.tech/docs"
                target="_blank"
                rel="noreferrer"
              >
                Testar na documentação
              </a>
              <a
                className={styles.secondary}
                href="#claude-skills"
              >
                Conhecer as Claude Skills
              </a>
            </p>
          </div>
          <figure className={styles.code}>
            <figcaption>Exemplo de resposta · nota fictícia · trecho</figcaption>
            <pre tabIndex={0}>
              <code>{SAMPLE_RESPONSE}</code>
            </pre>
          </figure>
        </div>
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
          </a>,{' '}
          <a href="https://github.com/melol007/melofin-web" target="_blank" rel="noreferrer">
            melofin-web
          </a>{' '}
          e{' '}
          <a href={SKILLS_URL} target="_blank" rel="noopener noreferrer">
            melofin-skills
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
