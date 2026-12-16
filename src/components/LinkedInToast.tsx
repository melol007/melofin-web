import { useEffect, useRef, useState } from 'react'
import styles from './LinkedInToast.module.css'

const STORAGE_KEY = 'melofin:linkedin-toast-oculto'
const PROFILE_URL = 'https://www.linkedin.com/in/lucasmelo-jose/'

// sessionStorage pode lançar erro em alguns modos de privacidade.
function isHidden() {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function hideForSession() {
  try {
    sessionStorage.setItem(STORAGE_KEY, '1')
  } catch {
    // Sem armazenamento, o aviso só fica fechado até recarregar a página.
  }
}

/** Duas notas curtas e baixas. Não toca se a pessoa ainda não interagiu com a página. */
function playChime() {
  if (!navigator.userActivation?.hasBeenActive || !window.AudioContext) return
  const audio = new AudioContext()
  const notes = [660, 880]
  notes.forEach((frequency, index) => {
    const start = audio.currentTime + index * 0.12
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.05, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35)
    oscillator.connect(gain).connect(audio.destination)
    oscillator.start(start)
    oscillator.stop(start + 0.4)
    if (index === notes.length - 1) oscillator.onended = () => void audio.close()
  })
}

type Props = {
  /** Vira true quando a pessoa usa uma ferramenta: antecipa o convite. */
  engaged?: boolean
  delayMs?: number
}

export function LinkedInToast({ engaged = false, delayMs = 20_000 }: Props) {
  const [elapsed, setElapsed] = useState(false)
  const [dismissed, setDismissed] = useState(isHidden)
  const played = useRef(false)
  const visible = !dismissed && (engaged || elapsed)

  useEffect(() => {
    const timer = window.setTimeout(() => setElapsed(true), delayMs)
    return () => window.clearTimeout(timer)
  }, [delayMs])

  useEffect(() => {
    if (!visible || played.current) return
    played.current = true
    playChime()
  }, [visible])

  function neverAgain() {
    hideForSession()
    setDismissed(true)
  }

  // A região aria-live precisa existir antes do conteúdo para ser anunciada.
  return (
    <div className={styles.region} role="status">
      {visible && (
        <div className={styles.toast}>
          <button
            type="button"
            className={styles.close}
            aria-label="Fechar aviso"
            onClick={() => setDismissed(true)}
          >
            ×
          </button>
          <p>Gostou das ferramentas? Vamos nos conectar no LinkedIn!</p>
          <div className={styles.actions}>
            <a href={PROFILE_URL} target="_blank" rel="noreferrer" onClick={neverAgain}>
              Conectar no LinkedIn
            </a>
            <button type="button" onClick={neverAgain}>
              Não mostrar novamente
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
