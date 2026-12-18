import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../lib/apiClient.ts'
import { prepareChime } from '../lib/chime.ts'
import { saveFile } from '../lib/download.ts'
import { SuccessDialog } from './SuccessDialog.tsx'

type Props = {
  /** Pede o arquivo à API, com a mesma entrada que gerou o resultado na tela. */
  load: (signal: AbortSignal) => Promise<Blob>
  filename: string
  label?: string
  busyLabel?: string
}

export function PdfButton({
  load,
  filename,
  label = 'Baixar relatório em PDF',
  busyLabel = 'Gerando PDF…',
}: Props) {
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef<AbortController | null>(null)

  useEffect(() => () => pending.current?.abort(), [])

  async function download() {
    const controller = new AbortController()
    pending.current = controller
    prepareChime()
    setBusy(true)
    setError('')
    try {
      const file = await load(controller.signal)
      if (controller.signal.aborted) return
      saveFile(file, filename)
      setSaved(true)
    } catch (failure) {
      if (controller.signal.aborted) return
      setError(failure instanceof ApiError ? failure.message : 'Não foi possível gerar o arquivo.')
    }
    setBusy(false)
  }

  return (
    <div>
      <button type="button" onClick={() => void download()} disabled={busy}>
        {busy ? busyLabel : label}
      </button>
      {error && <p role="alert">{error}</p>}
      {saved && <SuccessDialog filename={filename} onClose={() => setSaved(false)} />}
    </div>
  )
}
