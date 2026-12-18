import type { ReactNode } from 'react'

export type InstitutionalPath = '/sobre' | '/privacidade' | '/documentacao' | '/avisos'

const external = { target: '_blank', rel: 'noreferrer' }

const ENDPOINTS = [
  ['GET /healthz', 'Estado do serviço'],
  ['POST /api/v1/fiscal/nfe/analyze', 'Fiscal XML Inspector'],
  ['POST /api/v1/rtc/check', 'RTC Readiness'],
  ['POST /api/v1/reconciliation/ofx-csv', 'Conciliação OFX + CSV'],
  ['POST /api/v1/audit/journal-anomalies', 'Audit Lens'],
  ['POST /api/v1/ap/three-way-match', 'AP Three-Way Match'],
  ['POST /api/v1/pf/financiamento', 'Simulador de financiamento'],
  ['POST /api/v1/pf/financiamento/pdf', 'Relatório em PDF da simulação'],
  ['POST /api/v1/pf/metas', 'Planejador de metas'],
  ['POST /api/v1/pf/metas/pdf', 'Relatório em PDF da meta'],
  ['POST /api/v1/pf/fatura', 'Raio-X da fatura'],
  ['POST /api/v1/pf/fatura/pdf', 'Relatório em PDF da fatura'],
  ['GET /api/v1/market/indicators', 'Área de Mercado e faixa da Home'],
]

const PAGES: Record<InstitutionalPath, ReactNode> = {
  '/sobre': (
    <>
      <h1>Sobre</h1>
      <p>
        A MeloFin Tech é um projeto de portfólio de Lucas Melo: um laboratório de ferramentas para
        finanças, controladoria, auditoria e TaxTech no contexto brasileiro.
      </p>
      <p>
        O site é uma aplicação estática em React e TypeScript. A análise dos arquivos é feita por uma
        API separada, em Python e FastAPI. Não há IA generativa na análise.
      </p>
      <h2>Código e contato</h2>
      <ul>
        <li>
          <a href="https://github.com/melol007/melofin-web" {...external}>
            Código do site
          </a>
        </li>
        <li>
          <a href="https://github.com/melol007/melofin-api" {...external}>
            Código da API
          </a>
        </li>
        <li>
          <a href="https://github.com/melol007/melofin-skills" {...external}>
            Claude Skills (melofin-skills)
          </a>
        </li>
        <li>
          <a href="https://www.linkedin.com/in/lucasmelo-jose/" {...external}>
            LinkedIn
          </a>
        </li>
      </ul>
    </>
  ),
  '/privacidade': (
    <>
      <h1>Privacidade</h1>
      <p>
        <strong>Envie apenas dados fictícios ou anonimizados.</strong> O serviço é público e
        demonstrativo, e não há promessa de sigilo absoluto.
      </p>
      <h2>Seus arquivos</h2>
      <ul>
        <li>São enviados à API, processados temporariamente e descartados após a resposta.</li>
        <li>A API não tem banco de dados e não grava os arquivos nem os resultados.</li>
        <li>Os registros da aplicação não recebem o conteúdo dos arquivos.</li>
      </ul>
      <h2>Faturas</h2>
      <p>
        A fatura tem dados pessoais, como onde e quando você comprou. A API devolve as descrições
        para mostrar na tela e no PDF, sem gravá-las. Prefira arquivos fictícios ou anonimizados.
      </p>
      <h2>Simulações</h2>
      <p>
        Os valores que você digita, como a renda mensal, são enviados à API para o cálculo e para o
        PDF. Eles não são gravados.
      </p>
      <h2>No seu navegador</h2>
      <ul>
        <li>Arquivos e resultados não são salvos no armazenamento do navegador.</li>
        <li>
          Ficam guardadas apenas durante a sessão a sua escolha de não ver novamente o aviso do
          LinkedIn e as últimas cotações de câmbio e criptomoedas. No armazenamento local ficam as
          últimas taxas do Banco Central e a sua escolha de silenciar o som dos downloads.
        </li>
        <li>O CSV que você exportar é gravado no seu computador e fica sob sua responsabilidade.</li>
      </ul>
      <h2>Dados pessoais e terceiros</h2>
      <p>
        O site não pede nome, e-mail ou login e não usa ferramentas de análise de audiência. As
        empresas que hospedam o site e a API podem registrar dados técnicos de acesso, como o
        endereço IP, conforme as políticas delas. A API usa o IP, em memória, para limitar o número
        de envios.
      </p>
      <p>
        Seu navegador também se conecta diretamente a dois serviços externos, que recebem o seu
        endereço IP: o Google Fonts, para carregar as fontes, e a AwesomeAPI, para as cotações de
        câmbio e criptomoedas. Nenhum arquivo é enviado a eles. Os indicadores vêm da API da
        MeloFin.
      </p>
    </>
  ),
  '/documentacao': (
    <>
      <h1>Documentação</h1>
      <p>
        O contrato completo está na{' '}
        <a href="https://api.melofin.tech/docs" {...external}>
          documentação interativa da API
        </a>
        .
      </p>
      <h2>Rotas usadas pelo site</h2>
      <ul>
        {ENDPOINTS.map(([route, use]) => (
          <li key={route} style={{ overflowWrap: 'anywhere' }}>
            <code>{route}</code>: {use}
          </li>
        ))}
      </ul>
      <h2>Limites</h2>
      <ul>
        <li>5 MB por arquivo e 10 MB por envio.</li>
        <li>CSV e OFX: até 20.000 linhas ou lançamentos.</li>
        <li>Financiamento: prazo de até 420 meses. Metas: até 600 meses.</li>
        <li>Fatura: até 5 arquivos e 5.000 lançamentos; PDF de até 30 páginas, sem OCR.</li>
        <li>ZIP: até 100 arquivos, de 2 MB cada.</li>
        <li>Até 30 envios por minuto por pessoa, dentro de um limite total do serviço.</li>
      </ul>
      <h2>Primeira requisição</h2>
      <p>
        A API hiberna quando fica sem uso. A primeira resposta depois disso pode levar cerca de um
        minuto.
      </p>
    </>
  ),
  '/avisos': (
    <>
      <h1>Avisos e limitações</h1>
      <p>
        Projeto educacional. Os resultados são triagem para revisão humana: não são parecer
        contábil, fiscal ou jurídico, nem recomendação de investimento.
      </p>
      <ul>
        <li>Nada é pago, baixado, lançado em sistema ou transmitido a órgãos públicos.</li>
        <li>Não há validação de XSD, de assinatura ou de autorização na SEFAZ.</li>
        <li>
          O catálogo RTC tem uma única regra, sobre o grupo IBSCBS, só para o regime normal (CRT
          3), com revisão prevista até 30/06/2027. Essa data é uma revisão do catálogo, não um
          prazo legal. Não há cálculo de alíquotas ou créditos.
        </li>
        <li>A conciliação e o AP Match são heurísticas, não calibradas com dados reais.</li>
        <li>
          No AP Match, nota de homologação não comprova título, e nota de ajuste, devolução, crédito
          ou débito não é tratada como compra.
        </li>
        <li>Sinais de auditoria, inclusive Benford, não provam erro nem fraude.</li>
        <li>
          A simulação de financiamento não inclui seguros, tarifas, IOF ou correção do saldo, e não é
          o custo efetivo total (CET).
        </li>
        <li>
          O planejador de metas usa as taxas que você informa, constantes. Não considera inflação,
          risco de crédito, cobertura do FGC, preço de mercado nem come-cotas.
        </li>
        <li>
          No Raio-X da fatura, categorias, recorrências, valores atípicos e parcelas futuras são
          indícios. Confira o total com o da fatura.
        </li>
        <li>
          As cotações podem ser fictícias, atrasadas ou estar indisponíveis, conforme indicado na
          tela. Nunca são em tempo real.
        </li>
      </ul>
    </>
  ),
}

export function Institutional({ path }: { path: InstitutionalPath }) {
  return <div style={{ maxWidth: '44rem' }}>{PAGES[path]}</div>
}
