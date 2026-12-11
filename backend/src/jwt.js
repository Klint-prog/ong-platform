import crypto from 'crypto'

export const TOKEN_TTL_SECONDS = 12 * 60 * 60

function base64urlJson(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

export function signToken(payload, secret, ttlSeconds = TOKEN_TTL_SECONDS) {
  if (!secret) throw new Error('JWT_SECRET ausente.')
  const header = base64urlJson({ alg: 'HS256', typ: 'JWT' })
  const now = Math.floor(Date.now() / 1000)
  const body = base64urlJson({ ...payload, iat: now, exp: now + ttlSeconds })
  const data = `${header}.${body}`
  const signature = crypto.createHmac('sha256', secret).update(data).digest('base64url')
  return `${data}.${signature}`
}

export function verifyToken(token, secret) {
  if (!secret) throw new Error('JWT_SECRET ausente.')
  const parts = String(token || '').split('.')
  if (parts.length !== 3 || parts.some((part) => !part)) throw new Error('Token inválido.')
  const [headerPart, bodyPart, signaturePart] = parts
  const data = `${headerPart}.${bodyPart}`
  const expected = crypto.createHmac('sha256', secret).update(data).digest('base64url')
  const received = Buffer.from(signaturePart)
  const expectedBuf = Buffer.from(expected)
  if (received.length !== expectedBuf.length || !crypto.timingSafeEqual(received, expectedBuf)) {
    throw new Error('Token inválido.')
  }

  let header
  let payload
  try {
    header = JSON.parse(Buffer.from(headerPart, 'base64url').toString('utf8'))
    payload = JSON.parse(Buffer.from(bodyPart, 'base64url').toString('utf8'))
  } catch {
    throw new Error('Token inválido.')
  }

  if (header?.alg !== 'HS256' || header?.typ !== 'JWT') throw new Error('Token inválido.')
  const now = Math.floor(Date.now() / 1000)
  if (typeof payload?.exp !== 'number' || payload.exp <= now) throw new Error('Token expirado.')
  if (!payload.sub) throw new Error('Token inválido.')
  return payload
}
