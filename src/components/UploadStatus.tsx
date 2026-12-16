import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import styles from './UploadStatus.module.css'

export type Status = 'idle' | 'uploading' | 'processing' | 'success' | 'error'

const MESSAGES: Record<Status, string> = {
  idle: '',
  uploading: 'Enviando arquivo…',
  processing: 'Analisando…',
  success: 'Análise concluída.',
  error: '',
}

const COLD_START_AFTER_MS = 5_000

/** Aparece enquanto montado por mais de alguns segundos. */
export function ColdStartNotice() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), COLD_START_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [])

  if (!visible) return null
  return (
    <p className={styles.coldStart}>
      A API pode estar acordando. O primeiro acesso após um período parada leva cerca de um minuto.
    </p>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className={styles.error} role="alert">
      <p>
        <strong>Não foi possível concluir.</strong> {message}
      </p>
      {onRetry && (
        <button type="button" onClick={onRetry}>
          Tentar novamente
        </button>
      )}
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={styles.empty}>
      <p>
        <strong>{title}</strong>
      </p>
      {children && <p>{children}</p>}
    </div>
  )
}

type Props = {
  status: Status
  /** Mensagem do erro, quando status é "error". */
  error?: string
  onRetry?: () => void
}

export function UploadStatus({ status, error, onRetry }: Props) {
  const busy = status === 'uploading' || status === 'processing'
  return (
    <>
      {/* A região fica sempre no DOM para o leitor de tela anunciar as mudanças. */}
      <div aria-live="polite" className={styles.status}>
        {MESSAGES[status] && (
          <p className={busy ? styles.busy : styles.success}>{MESSAGES[status]}</p>
        )}
        {busy && <ColdStartNotice />}
      </div>
      {status === 'error' && (
        <ErrorState message={error ?? 'Ocorreu um erro inesperado.'} onRetry={onRetry} />
      )}
    </>
  )
}
