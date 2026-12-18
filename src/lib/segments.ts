// Os três contextos do site. Menu, breadcrumbs e páginas de entrada saem daqui.

export type Tool = { path: string; label: string; name: string; text: string }

export type Segment = {
  key: 'pf' | 'pj' | 'mercado'
  path: string
  short: string
  name: string
  intro: string
  tools: Tool[]
  /** Ainda sem tela no site: aparece só como texto, sem link. */
  planned: string[]
}

export const SEGMENTS: Segment[] = [
  {
    key: 'pf',
    path: '/pf',
    short: 'PF',
    name: 'Pessoa Física',
    intro: 'Ferramentas para as finanças pessoais.',
    tools: [
      {
        path: '/pf/financiamento',
        label: 'Financiamento',
        name: 'Simulador de financiamento',
        text: 'Compare SAC e Price, com amortização extra, saldo devedor e relatório em PDF.',
      },
      {
        path: '/pf/metas',
        label: 'Metas',
        name: 'Planejador de metas',
        text: 'Aporte, prazo ou saldo em poupança, CDB e Tesouro Selic, com relatório em PDF.',
      },
      {
        path: '/pf/fatura',
        label: 'Fatura',
        name: 'Raio-X da fatura',
        text: 'Categorias, recorrências e orçamento a partir de faturas em CSV, OFX ou PDF.',
      },
    ],
    planned: [],
  },
  {
    key: 'pj',
    path: '/pj',
    short: 'PJ',
    name: 'Pessoa Jurídica',
    intro: 'Triagem fiscal, conciliação e auditoria para empresas.',
    planned: [],
    tools: [
      {
        path: '/fiscal',
        label: 'Fiscal XML',
        name: 'Fiscal XML Inspector',
        text: 'Análise de NF-e em XML ou ZIP, com itens e achados por severidade.',
      },
      {
        path: '/rtc',
        label: 'RTC Readiness',
        name: 'RTC Readiness',
        text: 'Leitura de campos IBS, CBS e IS, com regras aplicadas e itens para revisão humana.',
      },
      {
        path: '/conciliacao',
        label: 'Conciliação',
        name: 'Conciliação OFX + CSV',
        text: 'Cruzamento de extrato bancário com planilha, com conciliados e exceções.',
      },
      {
        path: '/auditoria',
        label: 'Audit Lens',
        name: 'Audit Lens',
        text: 'Amostragem e testes estatísticos sobre lançamentos em CSV.',
      },
      {
        path: '/ap-match',
        label: 'AP Match',
        name: 'AP Three-Way Match',
        text: 'Relação entre XML de compra, contas a pagar e extrato bancário.',
      },
    ],
  },
  {
    key: 'mercado',
    path: '/mercado',
    short: 'Mercado',
    name: 'Mercado',
    intro: 'Indicadores e cotações, sempre com fonte e horário.',
    tools: [],
    planned: ['Indicadores do Banco Central', 'Moedas e criptomoedas', 'Ações'],
  },
]

export function segmentOf(path: string): Segment | undefined {
  return SEGMENTS.find((s) => s.path === path || s.tools.some((tool) => tool.path === path))
}
