import { useState } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { PdfButton } from '../components/PdfButton.tsx'
import { api } from '../lib/apiClient.ts'
import { money } from '../lib/format.ts'
import styles from './Learn.module.css'

// Cenário hipotético fixo, o mesmo do guia em PDF gerado pela API.
const CDI = 0.1365
const INFLATION = 0.045
const INCOME_TAX = 0.175 // aplicações de 361 a 720 dias

type Topic = { id: string; tab: string; content: ReactNode }

const TOPICS: Topic[] = [
  {
    id: 'selic',
    tab: 'Selic e CDI',
    content: (
      <>
        <div className={styles.cards}>
          <article>
            <h3>Taxa Selic</h3>
            <p>
              É a taxa básica de juros do país. Quem define a meta é o Copom, comitê do Banco
              Central, a cada 45 dias. Quando sobe, o crédito fica mais caro e a renda fixa tende a
              render mais.
            </p>
          </article>
          <article>
            <h3>CDI</h3>
            <p>
              É a taxa dos empréstimos de um dia entre bancos e anda muito perto da Selic. “100% do
              CDI” quer dizer que a aplicação rende o mesmo que ele.
            </p>
          </article>
        </div>
        <h3>Exemplo: R$ 1.000,00 por 1 ano, com a Selic em 13,75%</h3>
        <dl className={styles.compare}>
          <div>
            <dt>Poupança (isenta de IR)</dt>
            <dd>{money(79.87)}</dd>
          </div>
          <div>
            <dt>Tesouro Selic (líquido de IR)</dt>
            <dd>{money(113.44)}</dd>
          </div>
          <div>
            <dt>CDB 100% do CDI (líquido de IR)</dt>
            <dd>{money(112.61)}</dd>
          </div>
        </dl>
        <p className={styles.small}>
          Rendimento em um cenário hipotético, com TR de 0,1417% ao mês, CDI de 13,65% ao ano e
          taxas paradas o ano todo.
        </p>
      </>
    ),
  },
  {
    id: 'ipca',
    tab: 'Inflação (IPCA)',
    content: (
      <>
        <p>
          O IPCA, medido pelo IBGE, é o índice oficial de preços. Se os preços sobem, o mesmo
          dinheiro compra menos. Por isso, dinheiro parado na conta perde valor mesmo que o saldo
          não mude.
        </p>
        <h3>Exemplo: uma cesta de compras, com inflação de 4,5% no ano</h3>
        <dl className={styles.compare}>
          <div>
            <dt>A cesta hoje</dt>
            <dd>{money(1000)}</dd>
          </div>
          <div>
            <dt>A mesma cesta em 1 ano</dt>
            <dd>{money(1045)}</dd>
          </div>
          <div>
            <dt>O que seus R$ 1.000 parados passam a comprar</dt>
            <dd>{money(956.94)}</dd>
          </div>
        </dl>
        <p>
          <strong>Juro real</strong> é o que sobra depois da inflação: (1 + rendimento) ÷ (1 +
          inflação) − 1.
        </p>
      </>
    ),
  },
  {
    id: 'protecao',
    tab: 'Quem protege',
    content: (
      <div className={styles.cards}>
        <article>
          <h3>CVM</h3>
          <p>
            A Comissão de Valores Mobiliários fiscaliza o mercado de capitais: empresas na bolsa,
            fundos e ofertas. Atua contra fraudes, mas não garante retorno nem cobre perdas de
            mercado.
          </p>
        </article>
        <article>
          <h3>Banco Central (BCB)</h3>
          <p>Fiscaliza bancos, financeiras e meios de pagamento, e cuida da inflação com os juros.</p>
        </article>
        <article>
          <h3>B3</h3>
          <p>
            É a Bolsa do Brasil, onde ações e fundos imobiliários são negociados e onde muitos
            títulos ficam registrados.
          </p>
        </article>
        <article>
          <h3>FGC</h3>
          <p>
            O Fundo Garantidor de Créditos cobre até R$ 250 mil por CPF em cada instituição ou
            conglomerado, com teto de R$ 1 milhão a cada 4 anos. Vale para conta, poupança, CDB,
            LCI e LCA. Não cobre ações, fundos, FIIs nem Tesouro Direto.
          </p>
        </article>
      </div>
    ),
  },
  {
    id: 'mapa',
    tab: 'Mapa dos investimentos',
    content: (
      <>
        <div className={styles.cards}>
          <article>
            <h3>Reserva de emergência</h3>
            <p>
              <strong>Tesouro Selic e CDB com liquidez diária.</strong> O que importa é segurança e
              resgate rápido.
            </p>
          </article>
          <article>
            <h3>Objetivos de médio prazo</h3>
            <p>
              <strong>CDB prefixado ou IPCA+, LCI e LCA.</strong> LCI e LCA têm prazo de carência.
              Prefixados e IPCA+ podem render menos se resgatados antes.
            </p>
          </article>
          <article>
            <h3>Longo prazo e renda</h3>
            <p>
              <strong>Ações e FIIs.</strong> Com ações você vira sócio de empresas. FIIs
              distribuem rendimentos, em geral mensais e isentos de IR quando o fundo cumpre os
              requisitos legais. O preço oscila e há risco de perda.
            </p>
          </article>
        </div>
        <h3>Imposto de Renda na renda fixa</h3>
        <p>
          Sobre o rendimento: 22,5% até 180 dias, 20% até 360, 17,5% até 720 e 15% acima disso.
          Ações pagam 15% sobre o lucro, com isenção quando as vendas do mês somam até R$ 20 mil
          (day trade paga 20%). Lucro na venda de FIIs paga 20%.
        </p>
        <p>
          LCI, LCA, CRI e CRA: os emitidos e integralizados até 31/12/2026 seguem isentos de IR
          para pessoa física, mesmo se negociados depois. Os emitidos a partir de 01/01/2027 têm IR
          retido de 5% sobre o rendimento (Lei 15.588/2026).
        </p>
      </>
    ),
  },
]

function Dictionary() {
  const [active, setActive] = useState(TOPICS[0].id)
  return (
    <section aria-labelledby="dicionario">
      <h2 id="dicionario">Dicionário prático</h2>
      <div className={styles.tabs} role="group" aria-label="Escolher assunto">
        {TOPICS.map((topic) => (
          <button
            key={topic.id}
            type="button"
            aria-pressed={topic.id === active}
            onClick={() => setActive(topic.id)}
          >
            {topic.tab}
          </button>
        ))}
      </div>
      <div className={styles.panel} aria-live="polite">
        {TOPICS.find((topic) => topic.id === active)!.content}
      </div>
    </section>
  )
}

function IdleVersusInvested() {
  const [value, setValue] = useState(1000)
  // Os dois valores em poder de compra de hoje.
  const idle = value / (1 + INFLATION)
  const invested = (value * (1 + CDI * (1 - INCOME_TAX))) / (1 + INFLATION)
  const bars = [
    { label: 'Parado na conta', amount: idle, tone: styles.idle },
    { label: 'A 100% do CDI', amount: invested, tone: styles.invested },
  ]
  return (
    <section aria-labelledby="parado" className={styles.panel}>
      <h2 id="parado">Dinheiro parado vs. investido</h2>
      <label>
        Valor: <strong>{money(value)}</strong>
        <input
          type="range"
          min={100}
          max={10000}
          step={100}
          value={value}
          aria-valuetext={money(value)}
          onChange={(event) => setValue(Number(event.target.value))}
        />
      </label>
      <p>Depois de 1 ano, medido pelo que dá para comprar hoje:</p>
      <ul className={styles.bars}>
        {bars.map((bar) => (
          <li key={bar.label}>
            <span>{bar.label}</span>
            <span className={styles.track} aria-hidden="true">
              <span className={bar.tone} style={{ width: `${(bar.amount / invested) * 100}%` }} />
            </span>
            <strong>{money(bar.amount)}</strong>
          </li>
        ))}
      </ul>
      <p>
        Parado, você perde {money(value - idle)} de poder de compra. Investido, ganha{' '}
        {money(invested - value)}.
      </p>
      <p className={styles.small}>
        Cenário hipotético: CDI de 13,65% e inflação de 4,5% no ano, com IR de 17,5% sobre o
        rendimento.
      </p>
    </section>
  )
}

const QUESTIONS = [
  {
    text: 'Maria tem R$ 3.000 de reserva de emergência e pode precisar do dinheiro amanhã. O que faz mais sentido?',
    options: ['Ações de uma empresa conhecida', 'Tesouro Selic ou CDB com liquidez diária', 'LCA com carência de vários meses'],
    answer: 1,
    why: 'Reserva precisa de segurança e resgate rápido. Ações podem cair justo no dia do aperto, e a LCA não permite resgate antes da carência.',
  },
  {
    text: 'A inflação do ano foi 4,5% e seu investimento rendeu 4% já líquido. O que aconteceu com o seu poder de compra?',
    options: ['Aumentou 4%', 'Ficou igual', 'Diminuiu cerca de 0,5%'],
    answer: 2,
    why: 'O saldo subiu, mas os preços subiram mais: 1,04 ÷ 1,045 − 1 dá cerca de −0,48%.',
  },
  {
    text: 'Qual órgão fiscaliza fundos de investimento e empresas na bolsa no Brasil?',
    options: ['CVM', 'FGC', 'IBGE'],
    answer: 0,
    why: 'A CVM regula o mercado de capitais. O FGC é uma garantia para depósitos e alguns títulos, e o IBGE mede a inflação.',
  },
  {
    text: 'Por 1 ano, com o mesmo CDI: CDB a 100% do CDI ou LCI emitida em 2027 a 90% do CDI. Qual deixa mais dinheiro líquido?',
    options: ['CDB, porque 100 é maior que 90', 'LCI, porque paga menos IR', 'Os dois rendem igual'],
    answer: 1,
    why: 'Em 1 ano o CDB paga 17,5% de IR e sobra o equivalente a 82,5% do CDI. A LCI emitida em 2027 paga 5% e sobra 85,5%. A emitida até 2026 é isenta e entrega os 90%.',
  },
  {
    text: 'João tem R$ 300 mil em CDBs de um único banco, que quebra. Quanto o FGC garante?',
    options: ['Os R$ 300 mil', 'R$ 250 mil', 'Nada, CDB não tem garantia'],
    answer: 1,
    why: 'O limite é de R$ 250 mil por CPF em cada instituição ou conglomerado. O que passa disso depende da liquidação do banco.',
  },
  {
    text: 'Ana deve no rotativo do cartão e sobraram R$ 500 no mês. Qual o melhor primeiro passo?',
    options: ['Comprar um fundo imobiliário', 'Guardar na poupança', 'Abater a dívida do cartão'],
    answer: 2,
    why: 'Os juros do rotativo são muito maiores que o rendimento de qualquer aplicação conservadora. Quitar a dívida é o ganho mais certo.',
  },
]

function Quiz() {
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const done = Object.keys(answers).length === QUESTIONS.length
  const score = QUESTIONS.filter((q, i) => answers[i] === q.answer).length

  return (
    <section aria-labelledby="exercicios">
      <h2 id="exercicios">Teste o que você aprendeu</h2>
      <ol className={styles.quiz}>
        {QUESTIONS.map((question, index) => {
          const chosen = answers[index]
          const answered = chosen !== undefined
          return (
            <li key={question.text}>
              <p id={`pergunta-${index}`}>
                {index + 1}. {question.text}
              </p>
              <div role="group" aria-labelledby={`pergunta-${index}`}>
                {question.options.map((option, i) => {
                  const mark = !answered
                    ? ''
                    : i === question.answer
                      ? styles.right
                      : i === chosen
                        ? styles.wrong
                        : ''
                  return (
                    <button
                      key={option}
                      type="button"
                      className={mark}
                      aria-pressed={i === chosen}
                      disabled={answered}
                      onClick={() => setAnswers((current) => ({ ...current, [index]: i }))}
                    >
                      {option}
                      {answered && i === question.answer && ' ✓'}
                      {answered && i === chosen && i !== question.answer && ' ✗'}
                    </button>
                  )
                })}
              </div>
              <p role="status">
                {answered && (
                  <>
                    <strong>{chosen === question.answer ? 'Acertou!' : 'Não foi dessa vez.'}</strong>{' '}
                    {question.why}
                  </>
                )}
              </p>
            </li>
          )
        })}
      </ol>
      {done && (
        <div className={styles.score} role="status">
          <p>
            Você acertou <strong>{score}</strong> de {QUESTIONS.length}.
          </p>
          <button type="button" onClick={() => setAnswers({})}>
            Refazer exercícios
          </button>
        </div>
      )}
    </section>
  )
}

export function Learn({ onNavigate }: { onNavigate: (path: string) => void }) {
  function go(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate('/pf/metas')
  }

  return (
    <div className={styles.page}>
      <header>
        <h1>Investimentos na Prática: Do Zero à Primeira Aplicação</h1>
        <p>Os conceitos que importam, em português claro, com exemplos e exercícios.</p>
        <PdfButton
          load={(signal) => api.learningGuide(signal)}
          filename="melofin-guia-de-investimentos.pdf"
          label="Baixar Guia Completo em PDF"
        />
      </header>
      <Dictionary />
      <IdleVersusInvested />
      <Quiz />
      <p>
        Quer ver quanto guardar por mês?{' '}
        <a href="/pf/metas" onClick={go}>
          Abra o planejador de metas
        </a>
        .
      </p>
      <p className={styles.small}>
        Conteúdo educativo. Não é recomendação de compra ou venda nem consultoria de valores
        mobiliários. Regras de impostos e de proteção mudam: confira as fontes oficiais (CVM, Banco
        Central, FGC e Tesouro Direto).
      </p>
    </div>
  )
}
