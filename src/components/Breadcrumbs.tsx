import type { MouseEvent } from 'react'
import styles from './Breadcrumbs.module.css'

type Props = {
  /** Do início até a página atual; o último item não vira link. */
  trail: { path: string; label: string }[]
  onNavigate: (path: string) => void
}

export function Breadcrumbs({ trail, onNavigate }: Props) {
  function go(event: MouseEvent<HTMLAnchorElement>, path: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate(path)
  }

  return (
    <nav aria-label="Trilha de navegação" className={styles.trail}>
      <ol>
        {trail.map((item, index) => (
          <li key={item.path}>
            {index === trail.length - 1 ? (
              <span aria-current="page">{item.label}</span>
            ) : (
              <a href={item.path} onClick={(event) => go(event, item.path)}>
                {item.label}
              </a>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
