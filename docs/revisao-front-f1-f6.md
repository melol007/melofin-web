# Revisão do front-end: etapas F1 a F6

Data: 18/12/2026.

## O que mudou

- F1: seletor PF, PJ e Mercado, trilha de navegação e avisos do AP Match.
- F2: simulador de financiamento, com gráfico do saldo e PDF.
- F3: planejador de metas, com gráfico da evolução e PDF.
- F4: Raio-X da fatura, com envio de arquivos, gráficos, tabela filtrável e PDF.
- F5: área de Mercado; a faixa da Home passou a usar os dados da API.
- F6: revisão em celular e teclado, textos, README e este relatório.

## Verificações

- `npm run lint`, `tsc -b` e build de produção.
- Navegador, com arquivos fictícios e a API publicada: as oito ferramentas, a exportação CSV das
  cinco PJ e a geração do PDF das três PF (interceptada, sem gravar o arquivo).
- Largura de 375 px: sem rolagem horizontal nas páginas do site.
- Teclado: ordem de tabulação e foco visível na Home, em Mercado e no Raio-X da fatura.

## Não verificado

- Leitor de tela, outros navegadores e aparelhos reais.
- Faturas e extratos de bancos reais.
- Moedas e ações com feed real: a API publicada as devolve em demonstração.
- Abertura e leitura do PDF baixado pelo navegador.

## Situação conhecida

- Atualização posterior: câmbio e cripto voltaram a vir da AwesomeAPI, direto do navegador.
- As ações aparecem como demonstração enquanto a fonte estiver desligada na API.
- Os indicadores do Banco Central não têm variação informada; a tela não a calcula.
