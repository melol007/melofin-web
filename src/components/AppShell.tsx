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

const LINKEDIN_URL = 'https://www.linkedin.com/in/lucasmelo-jose/'
const SKILLS_URL = 'https://github.com/melol007/melofin-skills'

const RESOURCES = [
  { href: 'https://api.melofin.tech/docs', label: 'Documentação da API' },
  { href: 'https://github.com/melol007/melofin-api', label: 'GitHub: melofin-api' },
  { href: 'https://github.com/melol007/melofin-web', label: 'GitHub: melofin-web' },
  { href: SKILLS_URL, label: 'GitHub: melofin-skills' },
]

const CONTACTS = [
  { href: LINKEDIN_URL, label: 'linkedin.com/in/lucasmelo-jose' },
  { href: 'https://github.com/melol007', label: 'github.com/melol007' },
  { href: 'mailto:lucasmelomj4@gmail.com', label: 'lucasmelomj4@gmail.com' },
]

const external = { target: '_blank', rel: 'noopener noreferrer' }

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

  const internal = (item: { path: string; label: string }) => (
    <li key={item.path}>
      <a
        href={item.path}
        aria-current={pathname === item.path ? 'page' : undefined}
        onClick={(event) => go(event, item.path)}
      >
        {item.label}
      </a>
    </li>
  )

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
          <div className={styles.social}>
            <a className={styles.skills} href={SKILLS_URL} aria-label="Claude Skills" {...external}>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path
                  d="M12 12V2M12 12l5-8M12 12l8.500-4.500M12 12h10M12 12l8 6M12 12l4.500 9M12 12l-1 10M12 12l-7 7.500M12 12L2 14M12 12L3 7.500M12 12L7 3.500"
                  stroke="#000"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
              <span>Claude Skills</span>
            </a>
            <a
              className={styles.linkedin}
              href={LINKEDIN_URL}
              aria-label="LinkedIn de Lucas Melo"
              title="LinkedIn de Lucas Melo"
              {...external}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6c.6-1 1.9-1.9 3.8-1.9 3.2 0 3.9 2.1 3.9 4.9V21h-4v-6c0-1.4 0-3-1.9-3s-2.1 1.4-2.1 2.9V21h-4z"
                />
              </svg>
            </a>
          </div>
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
          <div className={styles.columns}>
            <div className={styles.about}>
              <MeloFinLogo height={22} />
              <p>Laboratório de ferramentas para finanças, controladoria, auditoria e TaxTech.</p>
            </div>
            <nav aria-labelledby="rodape-ferramentas">
              <h2 id="rodape-ferramentas">Ferramentas</h2>
              <ul>
                {NAV.slice(1).map(internal)}
              </ul>
            </nav>
            <nav aria-labelledby="rodape-institucional">
              <h2 id="rodape-institucional">Institucional</h2>
              <ul>
                {FOOTER_PAGES.map(internal)}
                {RESOURCES.map((link) => (
                  <li key={link.href}>
                    <a href={link.href} {...external}>
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <div>
              <h2>Contato &amp; Redes</h2>
              <p className={styles.name}>Lucas Melo</p>
              <ul>
                {CONTACTS.map((link) => (
                  <li key={link.href}>
                    <a href={link.href} {...(link.href.startsWith('https') ? external : {})}>
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className={styles.disclaimer}>
            Projeto educacional e de portfólio. As análises têm limitações e não substituem revisão
            profissional.
          </p>
        </div>
      </footer>
    </div>
  )
}
