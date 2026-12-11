const nativeStorage = typeof window !== 'undefined' ? window.localStorage : null
const TOKEN_KEY = 'ong_jwt'
const USER_KEY = 'ong_session_user'

function lerNativo(chave) {
  try {
    return nativeStorage?.getItem(chave) || ''
  } catch {
    return ''
  }
}

export function getToken() {
  return lerNativo(TOKEN_KEY)
}

export function getUsuarioSessao() {
  try {
    const salvo = lerNativo(USER_KEY)
    return salvo ? JSON.parse(salvo) : null
  } catch {
    nativeStorage?.removeItem(USER_KEY)
    return null
  }
}

function salvarUsuarioLocal(usuario) {
  if (!usuario) return null
  const { senha, token, ...seguro } = usuario
  nativeStorage?.setItem(USER_KEY, JSON.stringify(seguro))
  return seguro
}

export function limparSessaoLocal() {
  nativeStorage?.removeItem(TOKEN_KEY)
  nativeStorage?.removeItem(USER_KEY)
}

function urlDaRequisicao(input) {
  if (typeof input === 'string') return input
  if (typeof URL !== 'undefined' && input instanceof URL) return input.href
  return input?.url || ''
}

function ehApi(url) {
  if (url.startsWith('/api')) return true
  try {
    return new URL(url, 'http://localhost').pathname.startsWith('/api')
  } catch {
    return false
  }
}

function ehAuthPublica(url) {
  return url.includes('/api/auth/login') || url.includes('/api/auth/logout')
}

export function installAuthFetch() {
  if (typeof window === 'undefined' || window.__ongFetchPatched) return
  window.__ongFetchPatched = true
  const original = window.fetch.bind(window)
  window.fetch = async (input, init = {}) => {
    const url = urlDaRequisicao(input)
    const headers = new Headers(init.headers || (typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined))
    const token = getToken()
    if (ehApi(url) && token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`)
    }
    const response = await original(input, { ...init, headers })
    if (response.status === 401 && ehApi(url) && !ehAuthPublica(url)) {
      limparSessaoLocal()
      window.dispatchEvent(new CustomEvent('ong:unauthorized'))
    }
    return response
  }
}

export async function autenticarNaApi(email, senha) {
  let response
  try {
    response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, senha }),
    })
  } catch {
    return { ok: false, erro: 'Não foi possível conectar ao servidor. Tente novamente.' }
  }
  const dados = await response.json().catch(() => ({}))
  if (response.status === 429) {
    return { ok: false, erro: dados.error || 'Muitas tentativas de login. Aguarde e tente novamente.' }
  }
  if (!response.ok) return { ok: false, erro: dados.error || 'E-mail ou senha inválidos.' }
  if (dados.token) nativeStorage?.setItem(TOKEN_KEY, dados.token)
  return { ok: true, usuario: salvarUsuarioLocal(dados.usuario) }
}

export async function encerrarSessao() {
  try {
    await fetch('/api/auth/logout', { method: 'POST' })
  } catch {}
  limparSessaoLocal()
}

export async function atualizarPerfil(usuario) {
  const response = await fetch('/api/auth/me', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nome: usuario?.nome,
      telefone: usuario?.telefone,
      bio: usuario?.bio,
      fotoUrl: usuario?.fotoUrl,
    }),
  })
  if (!response.ok) {
    if (response.status === 401) return null
    return salvarUsuarioLocal(usuario)
  }
  const dados = await response.json().catch(() => ({}))
  return salvarUsuarioLocal(dados.usuario || usuario)
}
