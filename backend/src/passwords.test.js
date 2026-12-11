import test from 'node:test'
import assert from 'node:assert/strict'
import { hashSenha, hashSha256Legado, verificarSenha } from './passwords.js'

test('aceita hash SHA-256 legado e devolve bcrypt para regravar', async () => {
  const salt = 'ab'.repeat(16)
  const senha = 'senha-legada'
  const armazenada = `sha256$${salt}$${hashSha256Legado(senha, salt)}`
  const resultado = await verificarSenha(senha, armazenada, 4)
  assert.equal(resultado.valida, true)
  assert.match(resultado.novoHash, /^\$2[aby]\$/)

  const confirmado = await verificarSenha(senha, resultado.novoHash, 4)
  assert.equal(confirmado.valida, true)
  assert.equal(confirmado.novoHash, null)
})

test('rejeita senha diferente do hash SHA-256', async () => {
  const salt = 'cd'.repeat(16)
  const armazenada = `sha256$${salt}$${hashSha256Legado('certa', salt)}`
  const resultado = await verificarSenha('errada', armazenada, 4)
  assert.equal(resultado.valida, false)
  assert.equal(resultado.novoHash, null)
})

test('migra senha em texto puro para bcrypt', async () => {
  const resultado = await verificarSenha('texto-puro', 'texto-puro', 4)
  assert.equal(resultado.valida, true)
  assert.match(resultado.novoHash, /^\$2[aby]\$/)
  const confirmado = await verificarSenha('texto-puro', resultado.novoHash, 4)
  assert.equal(confirmado.valida, true)
})

test('rejeita texto puro diferente e senha vazia', async () => {
  assert.deepEqual(await verificarSenha('outra', 'texto-puro', 4), { valida: false, novoHash: null })
  assert.deepEqual(await verificarSenha('', 'texto-puro', 4), { valida: false, novoHash: null })
})

test('hash bcrypt confere sem pedir migração', async () => {
  const hash = await hashSenha('bcrypt-ok', 4)
  const resultado = await verificarSenha('bcrypt-ok', hash, 4)
  assert.equal(resultado.valida, true)
  assert.equal(resultado.novoHash, null)
  assert.equal((await verificarSenha('nao', hash, 4)).valida, false)
})
