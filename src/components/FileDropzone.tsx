import { useEffect, useId, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import styles from './FileDropzone.module.css'

// Limite por arquivo da melofin-api (MELOFIN_MAX_UPLOAD_BYTES). A requisição aceita até 10 MiB.
const MAX_BYTES = 5 * 1024 * 1024

const megabytes = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  return bytes < 1024 * 1024
    ? `${megabytes.format(bytes / 1024)} KB`
    : `${megabytes.format(bytes / (1024 * 1024))} MB`
}

type Props = {
  label: string
  /** Extensões aceitas, com ponto: ['.xml', '.zip']. */
  accept: string[]
  file: File | null
  onSelect: (file: File | null) => void
  disabled?: boolean
  maxBytes?: number
}

/** O arquivo fica só em memória, no estado de quem usa o componente. */
export function FileDropzone({
  label,
  accept,
  file,
  onSelect,
  disabled = false,
  maxBytes = MAX_BYTES,
}: Props) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)

  // Quando o formulário é limpo, o input nativo não pode continuar guardando o arquivo.
  useEffect(() => {
    if (!file && input.current) input.current.value = ''
  }, [file])

  function validate(candidate: File) {
    const name = candidate.name.toLowerCase()
    if (!accept.some((extension) => name.endsWith(extension))) {
      return `Formato não aceito. Envie um arquivo ${accept.join(' ou ')}.`
    }
    if (candidate.size === 0) return 'O arquivo está vazio.'
    if (candidate.size > maxBytes) {
      return `Arquivo com ${formatSize(candidate.size)}. O limite é ${formatSize(maxBytes)}.`
    }
    return ''
  }

  function take(files: FileList | null) {
    if (disabled || !files?.length) return
    const message = files.length > 1 ? 'Envie um arquivo por vez.' : validate(files[0])
    setError(message)
    onSelect(message ? null : files[0])
    if (message && input.current) input.current.value = ''
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    take(event.dataTransfer.files)
  }

  function remove() {
    setError('')
    onSelect(null)
    input.current?.focus()
  }

  return (
    <div className={styles.field}>
      <div
        className={dragging ? `${styles.zone} ${styles.dragging}` : styles.zone}
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false)
        }}
        onDrop={onDrop}
      >
        <input
          ref={input}
          id={id}
          type="file"
          className={styles.input}
          accept={accept.join(',')}
          disabled={disabled}
          aria-describedby={`${id}-ajuda ${id}-erro`}
          aria-invalid={error ? true : undefined}
          onChange={(event: ChangeEvent<HTMLInputElement>) => take(event.target.files)}
        />
        <label htmlFor={id}>
          <strong>{label}</strong>
          <span>Arraste o arquivo ou clique para escolher</span>
        </label>
        <p id={`${id}-ajuda`}>
          {accept.join(', ')} · até {formatSize(maxBytes)}
        </p>
      </div>

      {file && (
        <p className={styles.selected}>
          <span>
            {file.name} ({formatSize(file.size)})
          </span>
          <button type="button" onClick={remove} disabled={disabled}>
            Remover
          </button>
        </p>
      )}
      <p id={`${id}-erro`} className={styles.error} role="alert">
        {error}
      </p>
    </div>
  )
}
