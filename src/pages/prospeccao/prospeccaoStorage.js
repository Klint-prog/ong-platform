// Chave com prefixo "ong_" → sincronizada com o PostgreSQL pela camada
// postgresLocalStorage (chaves fora do prefixo ficam só em memória).
const STORAGE_KEY = 'ong_prospeccao_parceiros'

export const STATUS_RELACIONAMENTO = [
  { id: 'PROSPECCAO', label: 'Prospecção', cor: '#6B7280' },
  { id: 'PRIMEIRO_CONTATO', label: 'Primeiro contato', cor: '#2563EB' },
  { id: 'EM_CONVERSA', label: 'Em conversa', cor: '#D97706' },
  { id: 'PARCERIA_ATIVA', label: 'Parceria ativa', cor: '#16A34A' },
  { id: 'SEM_INTERESSE', label: 'Sem interesse', cor: '#DC2626' },
  { id: 'ARQUIVADO', label: 'Arquivado', cor: '#9CA3AF' },
]

export function statusInfo(id) {
  return STATUS_RELACIONAMENTO.find((s) => s.id === id) || STATUS_RELACIONAMENTO[0]
}

export function listarParceiros() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function salvarParceiros(lista) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(lista))
}

function novoId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `parceiro-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function parceiroVazio() {
  return {
    id: novoId(),
    razaoSocial: '',
    nomeFantasia: '',
    cnpj: '',
    tipo: 'Empresa',
    area: '',
    site: '',
    redes: { instagram: '', facebook: '', linkedin: '' },
    endereco: '',
    municipio: '',
    uf: '',
    email: '',
    telefone: '',
    situacaoCadastral: '',
    representantes: [], // { nome, cargo, contato }
    afinidade: '',
    status: 'PROSPECCAO',
    contatos: [], // { id, data, tipo, resumo, autor }
    fontes: [], // { descricao, data }
    criadoEm: new Date().toISOString(),
    atualizadoEm: new Date().toISOString(),
  }
}

export function novoContato(dados = {}) {
  return {
    id: novoId(),
    data: dados.data || new Date().toISOString(),
    tipo: dados.tipo || 'Ligação',
    resumo: dados.resumo || '',
    autor: dados.autor || '',
  }
}

// Consulta de CNPJ em base pública (via backend, que faz o proxy)
export async function consultarCnpj(cnpj) {
  const limpo = String(cnpj || '').replace(/\D/g, '')
  const resposta = await fetch(`/api/prospeccao/cnpj/${limpo}`)
  const dados = await resposta.json().catch(() => ({}))
  if (!resposta.ok) throw new Error(dados.error || 'Falha na consulta.')
  return dados
}

export function formatarCnpj(cnpj = '') {
  const d = String(cnpj).replace(/\D/g, '')
  if (d.length !== 14) return cnpj
  return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
}
