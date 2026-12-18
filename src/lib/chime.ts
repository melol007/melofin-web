// Acorde curto sintetizado no navegador: sem arquivo de áudio nem serviço externo.
const MUTE_KEY = 'melofin:sem-som'

export function isMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

export function setMuted(muted: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0')
  } catch {
    // sem armazenamento: a escolha vale só até fechar a página
  }
}

let context: AudioContext | null = null

/** Chamar no clique: o navegador só libera áudio a partir de um gesto. */
export function prepareChime() {
  try {
    context ??= new AudioContext()
    void context.resume()
  } catch {
    context = null
  }
}

/** Mi maior em arpejo (Mi, Sol#, Si, Mi), com cauda suave. */
export function playChime() {
  if (!context || isMuted()) return
  const start = context.currentTime + 0.02
  for (const [index, frequency] of [659.25, 830.61, 987.77, 1318.51].entries()) {
    const at = start + index * 0.07
    const tone = context.createOscillator()
    const volume = context.createGain()
    tone.type = 'sine'
    tone.frequency.value = frequency
    volume.gain.setValueAtTime(0, at)
    volume.gain.linearRampToValueAtTime(0.09, at + 0.015)
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 1.1)
    tone.connect(volume).connect(context.destination)
    tone.start(at)
    tone.stop(at + 1.2)
  }
}
