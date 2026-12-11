import test from 'node:test'
import assert from 'node:assert/strict'
import { redigirValorStorage } from './auth.js'

test('remove senhas ao persistir a lista legada de usuários', () => {
  const valor = JSON.stringify([
    { id: '1', email: 'a@ong.org', senha: 'sha256$abc$def', nome: 'Ana' },
    { id: '2', email: 'b@ong.org', nome: 'Bia' },
  ])
  const limpo = JSON.parse(redigirValorStorage('ong_auth_users', valor))
  assert.equal(limpo[0].senha, undefined)
  assert.equal(limpo[0].email, 'a@ong.org')
  assert.equal(limpo[1].nome, 'Bia')
  assert.equal(redigirValorStorage('ong.documentos', valor), valor)
})
