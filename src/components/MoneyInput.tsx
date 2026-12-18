import { useLayoutEffect, useRef } from 'react'
import type { ChangeEvent, InputHTMLAttributes } from 'react'
import { maskMoney } from '../lib/format.ts'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string
  onChange: (value: string) => void
}

/** Agrupa os milhares enquanto se digita e completa os centavos ao sair do campo. */
export function MoneyInput({ value, onChange, ...rest }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)

  // Depois de reformatar, o cursor volta para o mesmo ponto entre os dígitos.
  useLayoutEffect(() => {
    if (caret.current === null || !input.current) return
    let position = 0
    for (let left = caret.current; position < value.length && left > 0; position += 1) {
      if (value[position] !== '.') left -= 1
    }
    input.current.setSelectionRange(position, position)
    caret.current = null
  })

  function change(event: ChangeEvent<HTMLInputElement>) {
    const { value: typed, selectionStart } = event.target
    caret.current = typed.slice(0, selectionStart ?? typed.length).replace(/[^\d,]/g, '').length
    onChange(maskMoney(typed))
  }

  return (
    <input
      {...rest}
      ref={input}
      inputMode="decimal"
      autoComplete="off"
      value={value}
      onChange={change}
      onBlur={() => value && onChange(maskMoney(value, true))}
    />
  )
}
