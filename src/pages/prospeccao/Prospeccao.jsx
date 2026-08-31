import { useMemo, useState } from 'react'
import {
  Building2, Search, Plus, Users, Handshake, TrendingUp, ShieldCheck,
} from 'lucide-react'
import {
  listarParceiros, salvarParceiros, parceiroVazio, statusInfo, STATUS_RELACIONAMENTO, formatarCnpj,
} from './prospeccaoStorage'
import FichaParceiro from './FichaParceiro'

export default function Prospeccao() {
  const [parceiros, setParceiros] = useState(() => listarParceiros())
  const [busca, setBusca] = useState('')
  const [filtroStatus, setFiltroStatus] = useState('TODOS')
  const [abertoId, setAbertoId] = useState(null)

  const persistir = (lista) => {
    setParceiros(lista)
    salvarParceiros(lista)
  }

  const criarParceiro = () => {
    const novo = parceiroVazio()
    persistir([novo, ...parceiros])
    setAbertoId(novo.id)
  }

  const salvarParceiro = (atualizado) => {
    persistir(parceiros.map((p) => (p.id === atualizado.id ? { ...atualizado, atualizadoEm: new Date().toISOString() } : p)))
  }

  const excluirParceiro = (id) => {
    persistir(parceiros.filter((p) => p.id !== id))
    setAbertoId(null)
  }

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return parceiros.filter((p) => {
      if (filtroStatus !== 'TODOS' && p.status !== filtroStatus) return false
      if (!termo) return true
      return [p.razaoSocial, p.nomeFantasia, p.cnpj, p.area, p.municipio].some((c) => String(c || '').toLowerCase().includes(termo))
    })
  }, [parceiros, busca, filtroStatus])

  const resumo = useMemo(() => ({
    total: parceiros.length,
    ativas: parceiros.filter((p) => p.status === 'PARCERIA_ATIVA').length,
    emConversa: parceiros.filter((p) => ['PRIMEIRO_CONTATO', 'EM_CONVERSA'].includes(p.status)).length,
  }), [parceiros])

  const aberto = parceiros.find((p) => p.id === abertoId)
  if (aberto) {
    return <FichaParceiro parceiro={aberto} onSalvar={salvarParceiro} onExcluir={excluirParceiro} onVoltar={() => setAbertoId(null)} />
  }

  return (
    <div className="mod-captacao animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Prospecção de parceiros</h1>
          <p className="page-subtitle">Fichas de organizações e acompanhamento das conversas de parceria</p>
        </div>
        <button className="btn btn-primary" onClick={criarParceiro}><Plus size={16} /> Nova organização</button>
      </div>

      <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', borderRadius: 10, padding: '10px 14px', marginBottom: 16, fontSize: 13, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        <ShieldCheck size={15} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>Este módulo é destinado a <strong>organizações</strong> (empresas, ONGs, órgãos) e seus representantes no papel institucional, a partir de fontes públicas. Não o utilize para compilar dados da vida pessoal de indivíduos.</span>
      </div>

      <div className="grid-3" style={{ marginBottom: 20 }}>
        <div className="stat-card mod-captacao"><div className="stat-icon"><Building2 size={20} /></div><div><div className="stat-label">Organizações mapeadas</div><div className="stat-value">{resumo.total}</div></div></div>
        <div className="stat-card mod-dashboard"><div className="stat-icon"><TrendingUp size={20} /></div><div><div className="stat-label">Em conversa</div><div className="stat-value">{resumo.emConversa}</div></div></div>
        <div className="stat-card mod-projetos"><div className="stat-icon"><Handshake size={20} /></div><div><div className="stat-label">Parcerias ativas</div><div className="stat-value">{resumo.ativas}</div></div></div>
      </div>

      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, CNPJ, área ou cidade" style={{ paddingLeft: 32 }} />
        </div>
        <select value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)} style={{ maxWidth: 200 }}>
          <option value="TODOS">Todos os status</option>
          {STATUS_RELACIONAMENTO.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Organização</th>
                <th>CNPJ</th>
                <th>Área</th>
                <th>Cidade/UF</th>
                <th>Status</th>
                <th>Contatos</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.length === 0 && (
                <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--gray-400)', padding: 28 }}>
                  {parceiros.length === 0 ? 'Nenhuma organização cadastrada. Clique em “Nova organização” para começar.' : 'Nenhum resultado para o filtro atual.'}
                </td></tr>
              )}
              {filtrados.map((p) => {
                const s = statusInfo(p.status)
                return (
                  <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => setAbertoId(p.id)}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.nomeFantasia || p.razaoSocial || '(sem nome)'}</div>
                      {p.nomeFantasia && p.razaoSocial && <div style={{ fontSize: 12, color: 'var(--gray-400)' }}>{p.razaoSocial}</div>}
                    </td>
                    <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{p.cnpj ? formatarCnpj(p.cnpj) : '—'}</td>
                    <td>{p.area || '—'}</td>
                    <td>{[p.municipio, p.uf].filter(Boolean).join('/') || '—'}</td>
                    <td><span className="badge" style={{ background: `${s.cor}22`, color: s.cor }}>{s.label}</span></td>
                    <td><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--gray-500)' }}><Users size={13} /> {p.contatos?.length || 0}</span></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
