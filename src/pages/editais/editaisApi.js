const BASE = '/api/editais'

async function req(caminho, options = {}) {
  const response = await fetch(`${BASE}${caminho}`, {
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  })
  const dados = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(dados.error || `Erro ${response.status}`)
  return dados
}

export const editaisApi = {
  listarFontes: () => req('/fontes'),
  criarFonte: (fonte) => req('/fontes', { method: 'POST', body: fonte }),
  atualizarFonte: (id, fonte) => req(`/fontes/${id}`, { method: 'PUT', body: fonte }),
  excluirFonte: (id) => req(`/fontes/${id}`, { method: 'DELETE' }),
  verificarFonte: (id) => req(`/fontes/${id}/verificar`, { method: 'POST' }),
  verificarTodas: () => req('/verificar', { method: 'POST' }),
  achados: (arquivados = false) => req(`/achados?arquivados=${arquivados}`),
  resumo: () => req('/resumo'),
  marcarAchado: (id, dados) => req(`/achados/${id}`, { method: 'POST', body: dados }),
}
