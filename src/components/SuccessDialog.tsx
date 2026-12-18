import { useEffect, useRef, useState } from 'react'
import { isMuted, playChime, setMuted } from '../lib/chime.ts'
import styles from './SuccessDialog.module.css'

const OPEN_MS = 4000

export function SuccessDialog({ filename, onClose }: { filename: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [muted, setMutedState] = useState(isMuted)

  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
    playChime()
    const timer = setTimeout(() => element?.close(), OPEN_MS)
    return () => clearTimeout(timer)
  }, [])

  return (
    <dialog ref={dialog} className={styles.dialog} onClose={onClose} aria-labelledby="sucesso">
      <svg viewBox="0 0 52 52" aria-hidden="true">
        <circle cx="26" cy="26" r="23" />
        <path d="M15 27l8 8 15-17" />
      </svg>
      <p id="sucesso">Relatório MeloFin gerado com sucesso!</p>
      <small>{filename}</small>
      <div>
        <button type="button" onClick={() => dialog.current?.close()}>
          Fechar
        </button>
        <button
          type="button"
          aria-pressed={muted}
          onClick={() => {
            setMuted(!muted)
            setMutedState(!muted)
          }}
        >
          {muted ? 'Ativar som' : 'Silenciar som'}
        </button>
      </div>
    </dialog>
  )
}
