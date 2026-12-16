type Cell = string | number | null | undefined

// Planilhas executam como fórmula o texto iniciado por estes caracteres.
const FORMULA_START = /^[=+\-@\t\r]/
const PLAIN_NUMBER = /^-?[\d.]*\d(,\d+)?$/

function escape(value: Cell) {
  let text = value === null || value === undefined ? '' : String(value)
  if (FORMULA_START.test(text) && !PLAIN_NUMBER.test(text)) text = `'${text}`
  return /[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** CSV no padrão do Excel em pt-BR: separador ";", BOM UTF-8 e quebra CRLF. */
export function toCsv(header: string[], rows: Cell[][]) {
  return '﻿' + [header, ...rows].map((row) => row.map(escape).join(';')).join('\r\n')
}

/** Gera o arquivo no navegador; nada é enviado nem armazenado. */
export function downloadCsv(filename: string, header: string[], rows: Cell[][]) {
  const url = URL.createObjectURL(
    new Blob([toCsv(header, rows)], { type: 'text/csv;charset=utf-8' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}
