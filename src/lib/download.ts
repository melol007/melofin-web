/** Entrega ao navegador um arquivo já em memória. */
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // O Safari ainda lê a URL depois do clique.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
