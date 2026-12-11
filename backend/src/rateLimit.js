const WINDOW_MS = 15 * 60 * 1000
const MAX_ATTEMPTS = 10

export function criarLimitador({ windowMs = WINDOW_MS, max = MAX_ATTEMPTS, now = () => Date.now() } = {}) {
  const buckets = new Map()

  function ler(chave) {
    const instante = now()
    const lista = (buckets.get(chave) || []).filter((item) => instante - item < windowMs)
    if (lista.length) buckets.set(chave, lista)
    else buckets.delete(chave)
    return { instante, lista }
  }

  return {
    consultar(chave) {
      const { instante, lista } = ler(chave)
      if (lista.length < max) return { limitado: false, retryAfterSec: 0 }
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (instante - lista[0])) / 1000))
      return { limitado: true, retryAfterSec }
    },
    registrar(chave) {
      const { lista, instante } = ler(chave)
      lista.push(instante)
      if (buckets.size > 5000 && !buckets.has(chave)) {
        buckets.delete(buckets.keys().next().value)
      }
      buckets.set(chave, lista)
    },
    consumir(chave) {
      const atual = this.consultar(chave)
      if (atual.limitado) return atual
      this.registrar(chave)
      return { limitado: false, retryAfterSec: 0 }
    },
  }
}
