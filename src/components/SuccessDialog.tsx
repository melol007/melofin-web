import { useEffect, useRef } from 'react'
import { playChime } from '../lib/chime.ts'
import styles from './SuccessDialog.module.css'

const OPEN_MS = 4000

export function SuccessDialog({ filename, onClose }: { filename: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
    playChime()
    const timer = setTimeout(() => element?.close(), OPEN_MS)
    return () => clearTimeout(timer)
  }, [])

  return (
    <dialog ref={dialog} className={styles.dialog} onClose={onClose} aria-labelledby="sucesso">
      <button
        type="button"
        className={styles.close}
        aria-label="Fechar aviso"
        onClick={() => dialog.current?.close()}
      >
        ×
      </button>
      <svg viewBox="0 0 52 52" aria-hidden="true">
        <circle cx="26" cy="26" r="23" />
        <path d="M15 27l8 8 15-17" />
      </svg>
      <p id="sucesso">Relatório MeloFin gerado com sucesso!</p>
      <small>{filename}</small>
    </dialog>
  )
}
