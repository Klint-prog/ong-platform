import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { criarGuard, lerToken, registrarRotasAuth } from './auth.js'
import { hashSha256Legado } from './passwords.js'

process.env.JWT_SECRET = 'segredo-de-teste-com-32-chars!!'

function criarPool(usuarios) {
  return {
    async query(sql, params = []) {
      const texto = sql.replace(/\s+/g, ' ').trim()
      if (texto.startsWith('SELECT * FROM usuarios WHERE email')) {
        const row = [...usuarios.values()].find((usuario) => usuario.email === params[0])
        return { rows: row ? [row] : [], rowCount: row ? 1 : 0 }
      }
      if (texto.startsWith('SELECT * FROM usuarios WHERE id')) {
        const row = usuarios.get(params[0]) || null
        return { rows: row ? [row] : [], rowCount: row ? 1 : 0 }
      }
      if (texto.startsWith('UPDATE usuarios SET senha_hash')) {
        const row = usuarios.get(params[1])
        row.senha_hash = params[0]
        row.ultimo_acesso = new Date().toISOString()
        return { rows: [], rowCount: 1 }
      }
      if (texto.startsWith('UPDATE usuarios SET ultimo_acesso')) {
        const row = usuarios.get(params[0])
        row.ultimo_acesso = new Date().toISOString()
        return { rows: [], rowCount: 1 }
      }
      throw new Error(`SQL inesperado no teste: ${texto}`)
    },
  }
}

async function subir(usuarios) {
  const pool = criarPool(usuarios)
  const app = express()
  app.use(express.json())
  app.use(criarGuard(pool))
  registrarRotasAuth(app, pool)
  app.get('/api/health', (_req, res) => res.json({ ok: true }))
  app.get('/api/storage', (req, res) => res.json({ ok: true, email: req.usuario.email }))
  const server = await new Promise((resolve) => {
    const aberto = app.listen(0, '127.0.0.1', () => resolve(aberto))
  })
  return { server, base: `http://127.0.0.1:${server.address().port}` }
}

test('cookie de autenticação malformado conta como ausente', async () => {
  assert.equal(lerToken({ headers: { cookie: 'ong_token=%' } }), '')
  assert.equal(lerToken({ headers: { cookie: 'ong_token=abc%' } }), '')
  assert.equal(lerToken({ headers: { cookie: 'outra=1' } }), '')
})

test('login migra SHA-256, exige token nas rotas privadas e limita tentativas', async (t) => {
  const salt = 'ef'.repeat(16)
  const senha = 'senha-correta'
  const usuarios = new Map([
    ['legado', {
      id: 'legado',
      email: 'legado@ong.org',
      senha_hash: `sha256$${salt}$${hashSha256Legado(senha, salt)}`,
      nome: 'Legado',
      role: 'ADMIN',
      ativo: true,
      cargo: '',
      telefone: '',
      inicial: 'LE',
      cor: '#7c3aed',
      bio: '',
      foto_url: '',
      ultimo_acesso: null,
      criado_em: new Date().toISOString(),
      acessos_extras: {},
      bloqueios: {},
      exigir_troca_senha: false,
    }],
  ])
  const { server, base } = await subir(usuarios)
  t.after(() => new Promise((resolve) => server.close(resolve)))

  const saude = await fetch(`${base}/api/health`)
  assert.equal(saude.status, 200)

  const semToken = await fetch(`${base}/api/storage`)
  assert.equal(semToken.status, 401)
  const cookieQuebrado = await fetch(`${base}/api/storage`, { headers: { cookie: 'ong_token=%' } })
  assert.equal(cookieQuebrado.status, 401)

  const errado = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'legado@ong.org', senha: 'nao' }),
  })
  assert.equal(errado.status, 401)

  const login = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'legado@ong.org', senha }),
  })
  assert.equal(login.status, 200)
  const corpo = await login.json()
  assert.equal(corpo.usuario.email, 'legado@ong.org')
  assert.equal(corpo.usuario.senha, undefined)
  assert.match(corpo.token, /^[\w-]+\.[\w-]+\.[\w-]+$/)
  assert.match(usuarios.get('legado').senha_hash, /^\$2[aby]\$/)
  assert.match(login.headers.get('set-cookie') || '', /ong_token=/)
  assert.match(login.headers.get('set-cookie') || '', /HttpOnly/i)

  const privado = await fetch(`${base}/api/storage`, {
    headers: { Authorization: `Bearer ${corpo.token}` },
  })
  assert.equal(privado.status, 200)

  const cookie = (login.headers.get('set-cookie') || '').split(';')[0]
  const porCookie = await fetch(`${base}/api/storage`, { headers: { cookie } })
  assert.equal(porCookie.status, 200)

  let ultimo = 0
  for (let i = 0; i < 12; i += 1) {
    const resposta = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ataque@ong.org', senha: 'errada' }),
    })
    ultimo = resposta.status
  }
  assert.equal(ultimo, 429)
})
