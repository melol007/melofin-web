import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../lib/apiClient.ts'
import { saveFile } from '../lib/download.ts'

type Props = {
  /** Pede o PDF à API, com a mesma entrada que gerou o resultado na tela. */
  load: (signal: AbortSignal) => Promise<Blob>
  filename: string
}

export function PdfButton({ load, filename }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef<AbortController | null>(null)

  useEffect(() => () => pending.current?.abort(), [])

  async function download() {
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    setError('')
    try {
      const file = await load(controller.signal)
      if (controller.signal.aborted) return
      saveFile(file, filename)
    } catch (failure) {
      if (controller.signal.aborted) return
      setError(failure instanceof ApiError ? failure.message : 'Não foi possível gerar o PDF.')
    }
    setBusy(false)
  }

  return (
    <div>
      <button type="button" onClick={() => void download()} disabled={busy}>
        {busy ? 'Gerando PDF…' : 'Baixar relatório em PDF'}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
