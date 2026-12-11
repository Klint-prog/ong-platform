import crypto from 'crypto'
import bcrypt from 'bcryptjs'

const SHA_PREFIX = 'sha256$'
export const BCRYPT_ROUNDS = 12

function igual(a, b) {
  const esquerda = Buffer.from(String(a))
  const direita = Buffer.from(String(b))
  if (esquerda.length !== direita.length) return false
  return crypto.timingSafeEqual(esquerda, direita)
}

export function hashSha256Legado(senha, salt) {
  return crypto.createHash('sha256').update(`${salt}:${String(senha ?? '')}`).digest('hex')
}

const hashesFicticios = new Map()

export async function hashSenha(senha, rounds = BCRYPT_ROUNDS) {
  return bcrypt.hash(String(senha ?? ''), rounds)
}

async function trabalhoBcryptEquivalente(senha, rounds) {
  let hash = hashesFicticios.get(rounds)
  if (!hash) {
    hash = await hashSenha('senha-ficticia-nao-utilizavel', rounds)
    hashesFicticios.set(rounds, hash)
  }
  try {
    await bcrypt.compare(String(senha ?? ''), hash)
  } catch {
    // A comparação fictícia só iguala o tempo de uma falha bcrypt.
  }
}

/**
 * Confere a senha e, se o hash ainda for legado (SHA-256 com salt ou texto puro),
 * devolve um hash bcrypt para gravar no lugar.
 */
export async function verificarSenha(senhaDigitada, senhaArmazenada, rounds = BCRYPT_ROUNDS) {
  const armazenada = String(senhaArmazenada ?? '')
  const senha = String(senhaDigitada ?? '')
  if (!armazenada || !senha) return { valida: false, novoHash: null }

  if (armazenada.startsWith('$2a$') || armazenada.startsWith('$2b$') || armazenada.startsWith('$2y$')) {
    try {
      const valida = await bcrypt.compare(senha, armazenada)
      return { valida, novoHash: null }
    } catch {
      await trabalhoBcryptEquivalente(senha, rounds)
      return { valida: false, novoHash: null }
    }
  }

  if (armazenada.startsWith(SHA_PREFIX)) {
    const [, salt = '', hash = ''] = armazenada.split('$')
    const calculado = hashSha256Legado(senha, salt)
    if (!igual(calculado, hash)) {
      await trabalhoBcryptEquivalente(senha, rounds)
      return { valida: false, novoHash: null }
    }
    return { valida: true, novoHash: await hashSenha(senha, rounds) }
  }

  if (!igual(armazenada, senha)) {
    await trabalhoBcryptEquivalente(senha, rounds)
    return { valida: false, novoHash: null }
  }
  return { valida: true, novoHash: await hashSenha(senha, rounds) }
}
