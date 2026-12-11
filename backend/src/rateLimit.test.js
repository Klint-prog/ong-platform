import test from 'node:test'
import assert from 'node:assert/strict'
import { criarLimitador } from './rateLimit.js'

test('bloqueia depois do máximo de tentativas na janela', () => {
  let agora = 1_000_000
  const limite = criarLimitador({ windowMs: 1000, max: 3, now: () => agora })
  assert.equal(limite.consumir('ip').limitado, false)
  assert.equal(limite.consumir('ip').limitado, false)
  assert.equal(limite.consumir('ip').limitado, false)
  const bloqueado = limite.consumir('ip')
  assert.equal(bloqueado.limitado, true)
  assert.ok(bloqueado.retryAfterSec >= 1)

  agora += 1001
  assert.equal(limite.consumir('ip').limitado, false)
})
