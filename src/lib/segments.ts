// Os três contextos do site. Menu, breadcrumbs e páginas de entrada saem daqui.

export type Tool = {
  path: string
  label: string
  name: string
  text: string
  /** Desenho de traço numa grade 24 x 24. */
  icon: string
  input: string
  output: string
}

export type Segment = {
  key: 'pf' | 'pj' | 'mercado' | 'aprender'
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
        text: 'Veja quanto a parcela pesa, a renda mínima e quanto a amortização extra economiza.',
        icon: 'M3 11l9-7 9 7M5 10v10h14V10M9 20v-6h6v6',
        input: 'Valor, taxa e prazo',
        output: 'SAC x Price + PDF',
      },
      {
        path: '/pf/metas',
        label: 'Metas',
        name: 'Planejador de metas',
        text: 'Descubra quanto guardar por mês para chegar lá, em poupança, CDB ou Tesouro Selic.',
        icon: 'M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l8-8M16 4h4v4',
        input: 'Meta, prazo e valor inicial',
        output: 'Aporte mensal + PDF',
      },
      {
        path: '/pf/fatura',
        label: 'Fatura',
        name: 'Raio-X da fatura',
        text: 'Entenda para onde o dinheiro vai, o que se repete e quanto a fatura consome da renda.',
        icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
        input: 'PDF / CSV / OFX',
        output: 'Gráficos + PDF + Excel',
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
        text: 'Triagem de notas com itens e achados por severidade, antes de lançar.',
        icon: 'M7 3h7l5 5v13H7zM14 3v5h5M11 12l-2 3 2 3M15 12l2 3-2 3',
        input: 'XML / ZIP de NF-e',
        output: 'Itens e achados',
      },
      {
        path: '/rtc',
        label: 'RTC Readiness',
        name: 'RTC Readiness',
        text: 'Confira se os campos da reforma tributária estão preenchidos e o que precisa de revisão.',
        icon: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5',
        input: 'XML fiscal',
        output: 'Checagem IBS, CBS e IS',
      },
      {
        path: '/conciliacao',
        label: 'Conciliação',
        name: 'Conciliação OFX + CSV',
        text: 'Cruze o extrato com a planilha e foque só no que não bateu.',
        icon: 'M4 8h13l-3-3M20 16H7l3 3',
        input: 'OFX + CSV',
        output: 'Conciliados e exceções',
      },
      {
        path: '/auditoria',
        label: 'Audit Lens',
        name: 'Audit Lens',
        text: 'Amostragem e testes estatísticos para escolher o que revisar primeiro.',
        icon: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L21 21M8 11l2 2 3-4',
        input: 'CSV de lançamentos',
        output: 'Amostra e alertas',
      },
      {
        path: '/ap-match',
        label: 'AP Match',
        name: 'AP Three-Way Match',
        text: 'Relacione notas de compra, contas a pagar e pagamentos do extrato.',
        icon: 'M9 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM15 10a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
        input: 'XML / CSV / OFX',
        output: 'Pedido x conta x banco',
      },
    ],
  },
  {
    key: 'mercado',
    path: '/mercado',
    short: 'Mercado',
    name: 'Mercado',
    intro: 'Câmbio, criptomoedas e indicadores.',
    tools: [],
    planned: [],
  },
  {
    key: 'aprender',
    path: '/aprender',
    short: 'Aprenda',
    name: 'Aprenda a Investir',
    intro: 'Os conceitos básicos, com exemplos e exercícios.',
    tools: [],
    planned: [],
  },
]

export function segmentOf(path: string): Segment | undefined {
  return SEGMENTS.find((s) => s.path === path || s.tools.some((tool) => tool.path === path))
}
