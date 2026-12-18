import { api } from './apiClient.ts'

// Selic, TR e CDI para preencher o planejador. Se uma série falhar, vale o último valor conhecido.
export type Rates = { selic: string; tr: string; cdi: string }

const KEY = 'melofin:taxas'
/** Valores de 18/12/2026, usados só na primeira visita com a API fora. */
const LAST_KNOWN: Rates = { selic: '13,75', tr: '0,1417', cdi: '13,65' }
const IDS = { selic: 'selic_target', tr: 'tr', cdi: 'cdi' } as const

function saved(): Rates {
  try {
    return { ...LAST_KNOWN, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Rates>) }
  } catch {
    return LAST_KNOWN
  }
}

export async function loadRates(signal?: AbortSignal): Promise<{ rates: Rates; fresh: boolean }> {
  const rates = saved()
  let fresh = true
  try {
    const { items } = await api.indicators(signal)
    for (const key of Object.keys(IDS) as (keyof Rates)[]) {
      const item = items.find((i) => i.id === IDS[key])
      // Série em demonstração ou vazia não substitui um valor real.
      if (item?.value && item.status !== 'demo') rates[key] = String(item.value).replace('.', ',')
      else fresh = false
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(rates))
    } catch {
      // sem armazenamento: busca de novo na próxima visita
    }
  } catch {
    fresh = false
  }
  return { rates, fresh }
}
