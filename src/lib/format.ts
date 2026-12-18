// Formatação e leitura de números no padrão brasileiro. Contas ficam na API.

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const money = (value: string | number) => brl.format(value as `${number}`)
export const decimal = (value: string) => value.replace('.', ',')

/** "300.000,50", "300000,5" ou "300000.50" viram a string decimal da API; null se inválido. */
export function parseMoney(text: string): string | null {
  let value = text.replace(/R\$|\s/g, '')
  // No padrão brasileiro, ponto seguido de três dígitos separa milhar.
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(value)) value = value.replace(/\./g, '')
  value = value.replace(',', '.')
  return /^\d+(\.\d{1,2})?$/.test(value) ? value : null
}

/** Máscara de digitação: "50000" vira "50.000"; `complete` acrescenta os centavos. */
export function maskMoney(text: string, complete = false): string {
  const [whole, ...rest] = text.replace(/[^\d,]/g, '').split(',')
  if (!whole && rest.length === 0) return ''
  const grouped = whole.replace(/^0+(?=\d)/, '').slice(0, 10).replace(/\B(?=(\d{3})+(?!\d))/g, '.') || '0'
  const cents = rest.join('').slice(0, 2)
  if (complete) return `${grouped},${cents.padEnd(2, '0')}`
  return rest.length > 0 ? `${grouped},${cents}` : grouped
}

/** Taxa em %: vírgula ou ponto são sempre decimais. */
export function parseRate(text: string): string | null {
  const value = text.replace(/%|\s/g, '').replace(',', '.')
  return /^\d+(\.\d{1,8})?$/.test(value) ? value : null
}
