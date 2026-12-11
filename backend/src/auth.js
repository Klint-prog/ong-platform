import crypto from 'crypto'
import { hashSenha, verificarSenha } from './passwords.js'
import { signToken, verifyToken, TOKEN_TTL_SECONDS } from './jwt.js'
import { criarLimitador } from './rateLimit.js'

const USERS_STORAGE_KEY = 'ong_auth_users'
const COOKIE = 'ong_token'
const PUBLICOS = new Set([
  'GET /api/health',
  'POST /api/auth/login',
  'POST /api/auth/logout',
])

const limitadorLogin = criarLimitador()
let hashFicticio

async function hashParaTempoConstante(usuario) {
  if (usuario?.senha_hash) return usuario.senha_hash
  if (!hashFicticio) hashFicticio = await hashSenha('senha-ficticia-nao-utilizavel')
  return hashFicticio
}

export function exigirJwtSecret() {
  const secret = String(process.env.JWT_SECRET || '').trim()
  if (!secret) {
    console.error('JWT_SECRET não definido. A API recusa iniciar sem um segredo para assinar os tokens.')
    process.exit(1)
  }
  process.env.JWT_SECRET = secret
  return secret
}

export function lerToken(req) {
  const header = req.headers.authorization || ''
  if (header.startsWith('Bearer ')) {
    const token = header.slice(7).trim()
    if (token) return token
  }
  const bruto = req.headers.cookie || ''
  for (const parte of bruto.split(';')) {
    const [nome, ...resto] = parte.trim().split('=')
    if (nome === COOKIE) {
      try {
        return decodeURIComponent(resto.join('='))
      } catch {
        return ''
      }
    }
  }
  return ''
}

function cabecalhoCookie(token, { limpar = false } = {}) {
  const partes = [
    `${COOKIE}=${limpar ? '' : encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/api',
    limpar ? 'Max-Age=0' : `Max-Age=${TOKEN_TTL_SECONDS}`,
  ]
  if (process.env.COOKIE_SECURE === 'true') partes.push('Secure')
  return partes.join('; ')
}

export function redigirValorStorage(chave, valor) {
  if (chave !== USERS_STORAGE_KEY) return valor
  try {
    const parsed = JSON.parse(valor)
    if (!Array.isArray(parsed)) return valor
    const limpo = parsed.map((item) => {
      if (!item || typeof item !== 'object') return item
      const { senha, ...resto } = item
      return resto
    })
    return JSON.stringify(limpo)
  } catch {
    return valor
  }
}

function usuarioPublico(row) {
  return {
    id: row.id,
    nome: row.nome || '',
    email: row.email,
    role: row.role || 'VISUALIZADOR',
    ativo: row.ativo !== false,
    cargo: row.cargo || '',
    telefone: row.telefone || '',
    inicial: row.inicial || '',
    cor: row.cor || '#64748b',
    bio: row.bio || '',
    fotoUrl: row.foto_url || '',
    ultimoAcesso: row.ultimo_acesso || '',
    criadoEm: row.criado_em,
    acessosExtras: row.acessos_extras || {},
    bloqueios: row.bloqueios || {},
    exigirTrocaSenha: Boolean(row.exigir_troca_senha),
  }
}

function normalizarEmail(email) {
  return String(email || '').trim().toLowerCase()
}

function iniciais(nome = '') {
  const letras = String(nome || 'Usuário')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join('')
  return letras || 'U'
}

async function carregarPorId(pool, id) {
  const { rows } = await pool.query('SELECT * FROM usuarios WHERE id = $1', [id])
  return rows[0] || null
}

export function criarGuard(pool) {
  return async function guard(req, res, next) {
    if (!req.path.startsWith('/api')) return next()
    if (PUBLICOS.has(`${req.method} ${req.path}`)) return next()

    let token = ''
    try {
      token = lerToken(req)
    } catch {
      token = ''
    }
    if (!token) return res.status(401).json({ error: 'Não autenticado.' })

    let payload
    try {
      payload = verifyToken(token, process.env.JWT_SECRET)
    } catch {
      return res.status(401).json({ error: 'Não autenticado.' })
    }

    try {
      const usuario = await carregarPorId(pool, payload.sub)
      if (!usuario || usuario.ativo === false) return res.status(401).json({ error: 'Sessão inválida.' })
      req.usuario = usuario
      req.token = token
      next()
    } catch (error) {
      next(error)
    }
  }
}

export function registrarRotasAuth(app, pool) {
  app.post('/api/auth/login', async (req, res, next) => {
    try {
      const email = normalizarEmail(req.body?.email)
      const senha = String(req.body?.senha ?? '')
      const ip = req.ip || req.socket?.remoteAddress || 'desconhecido'
      const chave = `${ip}|${email || 'sem-email'}`
      const limite = limitadorLogin.consultar(chave)
      if (limite.limitado) {
        res.set('Retry-After', String(limite.retryAfterSec))
        return res.status(429).json({ error: 'Muitas tentativas de login. Tente novamente em alguns minutos.' })
      }
      if (!email || !senha) {
        limitadorLogin.registrar(chave)
        return res.status(401).json({ error: 'E-mail ou senha inválidos.' })
      }

      const { rows } = await pool.query('SELECT * FROM usuarios WHERE email = $1', [email])
      const usuario = rows[0]
      const resultado = await verificarSenha(senha, await hashParaTempoConstante(usuario))
      if (!usuario || !resultado.valida) {
        limitadorLogin.registrar(chave)
        return res.status(401).json({ error: 'E-mail ou senha inválidos.' })
      }
      if (usuario.ativo === false) return res.status(403).json({ error: 'Usuário inativo. Fale com um administrador.' })

      if (resultado.novoHash) {
        await pool.query(
          'UPDATE usuarios SET senha_hash = $1, ultimo_acesso = NOW(), atualizado_em = NOW() WHERE id = $2',
          [resultado.novoHash, usuario.id],
        )
      } else {
        await pool.query('UPDATE usuarios SET ultimo_acesso = NOW(), atualizado_em = NOW() WHERE id = $1', [usuario.id])
      }

      const token = signToken(
        { sub: usuario.id, email: usuario.email, role: usuario.role },
        process.env.JWT_SECRET,
      )
      const atualizado = await carregarPorId(pool, usuario.id)
      res.setHeader('Set-Cookie', cabecalhoCookie(token))
      res.json({ token, usuario: usuarioPublico(atualizado) })
    } catch (error) {
      next(error)
    }
  })

  app.post('/api/auth/logout', (_req, res) => {
    res.setHeader('Set-Cookie', cabecalhoCookie('', { limpar: true }))
    res.json({ ok: true })
  })

  app.get('/api/auth/me', async (req, res, next) => {
    try {
      const usuario = await carregarPorId(pool, req.usuario.id)
      if (!usuario || usuario.ativo === false) return res.status(401).json({ error: 'Sessão inválida.' })
      if (req.token) res.setHeader('Set-Cookie', cabecalhoCookie(req.token))
      res.json({ usuario: usuarioPublico(usuario) })
    } catch (error) {
      next(error)
    }
  })

  app.patch('/api/auth/me', async (req, res, next) => {
    try {
      const body = req.body || {}
      const nome = body.nome != null ? String(body.nome).slice(0, 160) : null
      const telefone = body.telefone != null ? String(body.telefone).slice(0, 40) : null
      const bio = body.bio != null ? String(body.bio).slice(0, 500) : null
      const fotoUrl = body.fotoUrl != null ? String(body.fotoUrl).slice(0, 2000) : null
      const { rows } = await pool.query(
        `UPDATE usuarios SET
           nome = COALESCE($2, nome),
           telefone = COALESCE($3, telefone),
           bio = COALESCE($4, bio),
           foto_url = COALESCE($5, foto_url),
           inicial = CASE WHEN $2 IS NULL THEN inicial ELSE $6 END,
           atualizado_em = NOW()
         WHERE id = $1
         RETURNING *`,
        [req.usuario.id, nome, telefone, bio, fotoUrl, nome != null ? iniciais(nome) : null],
      )
      res.json({ usuario: usuarioPublico(rows[0]) })
    } catch (error) {
      next(error)
    }
  })
}

async function garantirSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      senha_hash TEXT NOT NULL,
      nome TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'VISUALIZADOR',
      ativo BOOLEAN NOT NULL DEFAULT TRUE,
      cargo TEXT NOT NULL DEFAULT '',
      telefone TEXT NOT NULL DEFAULT '',
      inicial TEXT NOT NULL DEFAULT '',
      cor TEXT NOT NULL DEFAULT '#64748b',
      bio TEXT NOT NULL DEFAULT '',
      foto_url TEXT NOT NULL DEFAULT '',
      ultimo_acesso TIMESTAMPTZ,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      acessos_extras JSONB NOT NULL DEFAULT '{}'::jsonb,
      bloqueios JSONB NOT NULL DEFAULT '{}'::jsonb,
      exigir_troca_senha BOOLEAN NOT NULL DEFAULT FALSE
    );
  `)
}

function dataOuNull(valor) {
  if (!valor) return null
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return null
  return data.toISOString()
}

function comoObjeto(valor, fallback = {}) {
  if (valor && typeof valor === 'object' && !Array.isArray(valor)) return valor
  if (typeof valor === 'string') {
    try {
      const parsed = JSON.parse(valor)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
    } catch {}
  }
  return fallback
}

async function importarUsuariosLegados(pool) {
  const { rows } = await pool.query('SELECT valor FROM app_storage WHERE chave = $1', [USERS_STORAGE_KEY])
  if (!rows[0]?.valor) return 0
  let lista
  try {
    lista = JSON.parse(rows[0].valor)
  } catch {
    return 0
  }
  if (!Array.isArray(lista)) return 0

  let importados = 0
  for (const item of lista) {
    const email = normalizarEmail(item?.email)
    const senha = item?.senha
    if (!email || !senha) continue
    const existente = await pool.query('SELECT id FROM usuarios WHERE email = $1', [email])
    if (existente.rowCount) continue
    let id = String(item.id || crypto.randomUUID())
    const idOcupado = await pool.query('SELECT 1 FROM usuarios WHERE id = $1', [id])
    if (idOcupado.rowCount) id = crypto.randomUUID()
    await pool.query(
      `INSERT INTO usuarios (
         id, email, senha_hash, nome, role, ativo, cargo, telefone, inicial, cor,
         acessos_extras, bloqueios, exigir_troca_senha, ultimo_acesso, criado_em
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13,$14,COALESCE($15::timestamptz, NOW())
       )`,
      [
        id,
        email,
        String(senha),
        String(item.nome || 'Usuário'),
        String(item.role || 'VISUALIZADOR'),
        item.ativo !== false,
        String(item.cargo || ''),
        String(item.telefone || ''),
        String(item.inicial || iniciais(item.nome)),
        String(item.cor || '#64748b'),
        JSON.stringify(comoObjeto(item.acessosExtras)),
        JSON.stringify(comoObjeto(item.bloqueios)),
        Boolean(item.exigirTrocaSenha),
        dataOuNull(item.ultimoAcesso),
        dataOuNull(item.criadoEm),
      ],
    )
    importados += 1
  }

  const semSenha = redigirValorStorage(USERS_STORAGE_KEY, rows[0].valor)
  if (semSenha !== rows[0].valor) {
    await pool.query(
      'UPDATE app_storage SET valor = $1, atualizado_em = NOW() WHERE chave = $2',
      [semSenha, USERS_STORAGE_KEY],
    )
  }
  return importados
}

async function semearAdministrador(pool) {
  const email = normalizarEmail(process.env.ADMIN_EMAIL)
  const senha = String(process.env.ADMIN_PASSWORD || '')
  if (!email || !senha) {
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM usuarios')
    if (!rows[0].n) {
      console.warn('ADMIN_EMAIL e ADMIN_PASSWORD não definidos e não há usuários. Ninguém consegue entrar até o administrador inicial ser configurado.')
    }
    return
  }
  if (!email.includes('@')) {
    console.warn('ADMIN_EMAIL inválido. O administrador inicial não foi criado.')
    return
  }
  const existente = await pool.query('SELECT id FROM usuarios WHERE email = $1', [email])
  if (existente.rowCount) return
  const hash = await hashSenha(senha)
  await pool.query(
    `INSERT INTO usuarios (id, email, senha_hash, nome, role, ativo, inicial, cor, exigir_troca_senha)
     VALUES ($1, $2, $3, 'Administrador', 'ADMIN', TRUE, 'AD', '#7c3aed', FALSE)`,
    [crypto.randomUUID(), email, hash],
  )
  console.log(`Administrador inicial criado para ${email}.`)
}

export async function prepararAutenticacao(pool) {
  await garantirSchema(pool)
  const importados = await importarUsuariosLegados(pool)
  if (importados) console.log(`Contas legadas importadas para autenticação: ${importados}.`)
  await semearAdministrador(pool)
}
