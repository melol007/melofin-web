import type { MouseEvent } from 'react'
import styles from './LearnBanner.module.css'

export function LearnBanner({ onNavigate }: { onNavigate: (path: string) => void }) {
  function go(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate('/aprender')
  }

  return (
    <a className={styles.banner} href="/aprender" onClick={go}>
      <strong>Novo por aqui?</strong>
      <span>Entenda na prática o que é Selic, IPCA, CVM e como começar a investir</span>
      <i aria-hidden="true">→</i>
    </a>
  )
}
