# MeloFin Tech

Portfólio técnico de ferramentas de finanças, controladoria, auditoria e TaxTech. Projeto educacional.

- Site: https://melofin.tech
- API: https://github.com/melol007/melofin-api
- Documentação da API: https://api.melofin.tech/docs

## Áreas

| Área | Rota | Ferramentas |
| --- | --- | --- |
| Pessoa Física | `/pf` | Simulador de financiamento, Planejador de metas, Raio-X da fatura |
| Pessoa Jurídica | `/pj` | Fiscal XML Inspector, RTC Readiness, Conciliação OFX + CSV, Audit Lens, AP Three-Way Match |
| Mercado | `/mercado` | Indicadores do Banco Central, moedas, cripto e ações |

As ferramentas PF geram relatório em PDF no back-end. As PJ exportam CSV no navegador.

## Dados de mercado

A faixa da Home e `/mercado` leem os mesmos dados. Câmbio e cripto vêm da AwesomeAPI, direto
pelo navegador, com cache de 5 minutos em `sessionStorage`. Indicadores e ações vêm das rotas
`/api/v1/market/*`; em modo demonstração os valores são fictícios e a tela os marca como tal.

## Desenvolvimento

```bash
npm install
npm run dev
```

Para usar o proxy do Vite, copie `.env.example` para `.env.local` e deixe `VITE_API_BASE_URL`
vazio.

## Verificação

```bash
npm run lint
npm run build
```

Não há testes automatizados no front-end; as telas são conferidas no navegador.

## Estrutura

- `src/pages/`: uma tela por rota
- `src/components/`: peças comuns, inclusive os gráficos em SVG
- `src/lib/`: cliente da API, segmentos, dados de mercado e formatação
- `src/types/`: contratos da API
- `vercel.json`: cabeçalhos de segurança (CSP) e reescrita das rotas

Envie apenas dados fictícios ou anonimizados.
