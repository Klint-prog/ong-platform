import test from 'node:test'
import assert from 'node:assert/strict'
import { signToken, verifyToken } from './jwt.js'

const SECRET = 'segredo-de-teste-com-32-chars!!'

test('assina e verifica um JWT HS256', () => {
  const token = signToken({ sub: 'user-1', email: 'a@ong.org', role: 'ADMIN' }, SECRET, 60)
  const payload = verifyToken(token, SECRET)
  assert.equal(payload.sub, 'user-1')
  assert.equal(payload.email, 'a@ong.org')
  assert.equal(payload.role, 'ADMIN')
  assert.equal(typeof payload.exp, 'number')
})

test('rejeita assinatura alterada, segredo errado e token expirado', () => {
  const token = signToken({ sub: 'user-1' }, SECRET, 60)
  const [header, body, signature] = token.split('.')
  assert.throws(() => verifyToken(`${header}.${body}.${signature.slice(0, -2)}aa`, SECRET))
  assert.throws(() => verifyToken(token, 'outro-segredo-de-teste-32-chars'))
  const expirado = signToken({ sub: 'user-1' }, SECRET, -10)
  assert.throws(() => verifyToken(expirado, SECRET), /expirado/i)
})

test('rejeita alg none e token incompleto', () => {
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')
  const body = Buffer.from(JSON.stringify({ sub: 'x', exp: Math.floor(Date.now() / 1000) + 60 })).toString('base64url')
  assert.throws(() => verifyToken(`${header}.${body}.`, SECRET))
  assert.throws(() => verifyToken('nao-e-jwt', SECRET))
})
