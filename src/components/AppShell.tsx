import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { MeloFinLogo } from './MeloFinLogo.tsx'
import styles from './AppShell.module.css'

const NAV = [
  { path: '/', label: 'Início' },
  { path: '/fiscal', label: 'Fiscal XML' },
  { path: '/rtc', label: 'RTC Readiness' },
  { path: '/conciliacao', label: 'Conciliação' },
  { path: '/auditoria', label: 'Audit Lens' },
  { path: '/ap-match', label: 'AP Match' },
]

const FOOTER_PAGES = [
  { path: '/sobre', label: 'Sobre' },
  { path: '/privacidade', label: 'Privacidade' },
  { path: '/documentacao', label: 'Documentação' },
  { path: '/avisos', label: 'Avisos' },
]

const FOOTER_LINKS = [
  { href: 'https://github.com/melol007/melofin-api', label: 'GitHub da API' },
  { href: 'https://github.com/melol007/melofin-web', label: 'GitHub do site' },
  { href: 'https://api.melofin.tech/docs', label: 'Documentação da API' },
]

type Props = {
  pathname: string
  onNavigate: (path: string) => void
  children: ReactNode
}

export function AppShell({ pathname, onNavigate, children }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)

  // Na troca de página, leva o foco ao conteúdo (leitores de tela e teclado).
  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    setMenuOpen(false)
    window.scrollTo(0, 0)
    mainRef.current?.focus({ preventScroll: true })
  }, [pathname])

  function go(event: MouseEvent<HTMLAnchorElement>, path: string) {
    // Ctrl/Cmd/Shift + clique continuam abrindo nova aba ou janela.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setMenuOpen(false)
    onNavigate(path)
  }

  return (
    <div className={styles.shell}>
      <a className={styles.skip} href="#conteudo">
        Pular para o conteúdo
      </a>

      <header
        className={styles.header}
        onKeyDown={(event) => event.key === 'Escape' && setMenuOpen(false)}
      >
        <div className={styles.bar}>
          <a className={styles.brand} href="/" onClick={(event) => go(event, '/')}>
            <MeloFinLogo height={24} />
          </a>
          <button
            type="button"
            className={styles.toggle}
            aria-expanded={menuOpen}
            aria-controls="menu-principal"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? 'Fechar' : 'Menu'}
          </button>
          <nav
            id="menu-principal"
            aria-label="Principal"
            className={menuOpen ? `${styles.nav} ${styles.open}` : styles.nav}
          >
            <ul>
              {NAV.map((item) => (
                <li key={item.path}>
                  <a
                    href={item.path}
                    aria-current={pathname === item.path ? 'page' : undefined}
                    onClick={(event) => go(event, item.path)}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main id="conteudo" ref={mainRef} tabIndex={-1} className={styles.main}>
        {children}
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <p>
            Projeto educacional e de portfólio. As análises têm limitações e não substituem revisão
            profissional.
          </p>
          <ul>
            {FOOTER_PAGES.map((item) => (
              <li key={item.path}>
                <a
                  href={item.path}
                  aria-current={pathname === item.path ? 'page' : undefined}
                  onClick={(event) => go(event, item.path)}
                >
                  {item.label}
                </a>
              </li>
            ))}
            {FOOTER_LINKS.map((link) => (
              <li key={link.href}>
                <a href={link.href} target="_blank" rel="noreferrer">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </footer>
    </div>
  )
}
