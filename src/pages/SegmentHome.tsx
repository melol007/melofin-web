import type { MouseEvent } from 'react'
import type { Segment } from '../lib/segments.ts'
import styles from './SegmentHome.module.css'

type Props = { segment: Segment; onNavigate: (path: string) => void }

export function SegmentHome({ segment, onNavigate }: Props) {
  function go(event: MouseEvent<HTMLAnchorElement>, path: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate(path)
  }

  return (
    <>
      <h1>{segment.name}</h1>
      <p>{segment.intro}</p>
      {segment.tools.length > 0 && (
        <ul className={styles.list}>
          {segment.tools.map((tool) => (
            <li key={tool.path}>
              <h2>
                <a href={tool.path} onClick={(event) => go(event, tool.path)}>
                  {tool.name}
                </a>
              </h2>
              <p>{tool.text}</p>
            </li>
          ))}
        </ul>
      )}
      {segment.planned.length > 0 && (
        <>
          <h2>Em preparação</h2>
          <p>Estas telas ainda não estão disponíveis no site.</p>
          <ul>
            {segment.planned.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
