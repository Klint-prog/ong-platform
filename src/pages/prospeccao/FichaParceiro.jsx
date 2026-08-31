import { useState } from 'react'
import {
  ChevronLeft, Download, Search, Trash2, Plus, Save, Loader2, ExternalLink,
  Instagram, Facebook, Linkedin, Globe, MapPin, Mail, Phone, UserPlus, MessageSquarePlus,
} from 'lucide-react'
import {
  consultarCnpj, statusInfo, STATUS_RELACIONAMENTO, novoContato, formatarCnpj,
} from './prospeccaoStorage'

const TIPOS_CONTATO = ['Ligação', 'E-mail', 'Reunião', 'Mensagem', 'Evento', 'Outro']

export default function FichaParceiro({ parceiro, onSalvar, onExcluir, onVoltar }) {
  const [dados, setDados] = useState(parceiro)
  const [consultando, setConsultando] = useState(false)
  const [erroCnpj, setErroCnpj] = useState('')
  const [novoCont, setNovoCont] = useState({ tipo: 'Ligação', resumo: '', autor: '' })

  const set = (campo, valor) => setDados((d) => ({ ...d, [campo]: valor }))
  const setRede = (rede, valor) => setDados((d) => ({ ...d, redes: { ...d.redes, [rede]: valor } }))

  const salvar = () => onSalvar(dados)

  const buscarCnpj = async () => {
    setErroCnpj('')
    setConsultando(true)
    try {
      const r = await consultarCnpj(dados.cnpj)
      setDados((d) => ({
        ...d,
        cnpj: r.cnpj || d.cnpj,
        razaoSocial: r.razaoSocial || d.razaoSocial,
        nomeFantasia: r.nomeFantasia || d.nomeFantasia,
        area: d.area || r.atividadePrincipal,
        endereco: r.logradouro || d.endereco,
        municipio: r.municipio || d.municipio,
        uf: r.uf || d.uf,
        email: r.email || d.email,
        telefone: r.telefone || d.telefone,
        situacaoCadastral: r.situacao || '',
        representantes: d.representantes.length ? d.representantes : (r.socios || []).map((s) => ({ nome: s.nome, cargo: s.qualificacao, contato: '' })),
        fontes: [{ descricao: r.fonte, data: r.consultadoEm }, ...d.fontes.filter((f) => !f.descricao?.includes('BrasilAPI'))],
      }))
    } catch (e) {
      setErroCnpj(e.message)
    } finally {
      setConsultando(false)
    }
  }

  const addRepresentante = () => set('representantes', [...dados.representantes, { nome: '', cargo: '', contato: '' }])
  const setRepresentante = (i, campo, valor) => set('representantes', dados.representantes.map((r, idx) => (idx === i ? { ...r, [campo]: valor } : r)))
  const removeRepresentante = (i) => set('representantes', dados.representantes.filter((_, idx) => idx !== i))

  const registrarContato = () => {
    if (!novoCont.resumo.trim()) return
    const contato = novoContato(novoCont)
    setDados((d) => ({ ...d, contatos: [contato, ...(d.contatos || [])] }))
    setNovoCont({ tipo: 'Ligação', resumo: '', autor: '' })
  }
  const removerContato = (id) => setDados((d) => ({ ...d, contatos: d.contatos.filter((c) => c.id !== id) }))

  const exportarFicha = () => {
    const linhas = [
      `FICHA DE PROSPECÇÃO — ${dados.nomeFantasia || dados.razaoSocial}`,
      '='.repeat(50),
      `Razão social: ${dados.razaoSocial}`,
      `Nome fantasia: ${dados.nomeFantasia}`,
      `CNPJ: ${dados.cnpj ? formatarCnpj(dados.cnpj) : '—'}`,
      `Situação cadastral: ${dados.situacaoCadastral || '—'}`,
      `Tipo: ${dados.tipo}   |   Área: ${dados.area}`,
      `Endereço: ${[dados.endereco, dados.municipio, dados.uf].filter(Boolean).join(', ')}`,
      `Site: ${dados.site || '—'}`,
      `E-mail: ${dados.email || '—'}   |   Telefone: ${dados.telefone || '—'}`,
      `Status: ${statusInfo(dados.status).label}`,
      '',
      'REPRESENTANTES:',
      ...(dados.representantes.length ? dados.representantes.map((r) => `  - ${r.nome} (${r.cargo || 'cargo não informado'})${r.contato ? ' — ' + r.contato : ''}`) : ['  (nenhum)']),
      '',
      'AFINIDADE COM A CAUSA:',
      `  ${dados.afinidade || '—'}`,
      '',
      'HISTÓRICO DE CONTATOS:',
      ...(dados.contatos?.length ? dados.contatos.map((c) => `  [${new Date(c.data).toLocaleString('pt-BR')}] ${c.tipo}${c.autor ? ' · ' + c.autor : ''}\n    ${c.resumo}`) : ['  (nenhum)']),
      '',
      'FONTES:',
      ...(dados.fontes?.length ? dados.fontes.map((f) => `  - ${f.descricao} (${f.data ? new Date(f.data).toLocaleDateString('pt-BR') : ''})`) : ['  (nenhuma)']),
    ]
    const blob = new Blob([linhas.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ficha-${(dados.nomeFantasia || dados.razaoSocial || 'parceiro').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.txt`
    document.body.appendChild(a); a.click(); document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const s = statusInfo(dados.status)

  return (
    <div className="mod-captacao animate-fade-in">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-ghost btn-icon" onClick={onVoltar}><ChevronLeft size={18} /></button>
          <div>
            <h1 className="page-title">{dados.nomeFantasia || dados.razaoSocial || 'Nova organização'}</h1>
            <p className="page-subtitle">Ficha de prospecção e histórico de relacionamento</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline" onClick={exportarFicha}><Download size={15} /> Exportar</button>
          <button className="btn btn-outline" style={{ color: 'var(--red-600)' }} onClick={() => { if (window.confirm('Excluir esta organização e todo o histórico?')) onExcluir(dados.id) }}><Trash2 size={15} /> Excluir</button>
          <button className="btn btn-primary" onClick={salvar}><Save size={15} /> Salvar</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        {/* Coluna esquerda: identidade */}
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="card" style={{ display: 'grid', gap: 12 }}>
            <strong>Identificação (CNPJ)</strong>
            <div style={{ display: 'flex', gap: 8 }}>
              <input value={dados.cnpj} onChange={(e) => set('cnpj', e.target.value)} placeholder="00.000.000/0000-00" />
              <button className="btn btn-outline" onClick={buscarCnpj} disabled={consultando}>
                {consultando ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />} Consultar
              </button>
            </div>
            {erroCnpj && <div style={{ color: 'var(--red-600)', fontSize: 13 }}>{erroCnpj}</div>}
            {dados.situacaoCadastral && <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Situação na Receita: <strong>{dados.situacaoCadastral}</strong></div>}
            <div className="grid-2">
              <div><label>Razão social</label><input value={dados.razaoSocial} onChange={(e) => set('razaoSocial', e.target.value)} /></div>
              <div><label>Nome fantasia</label><input value={dados.nomeFantasia} onChange={(e) => set('nomeFantasia', e.target.value)} /></div>
            </div>
            <div className="grid-2">
              <div><label>Tipo</label>
                <select value={dados.tipo} onChange={(e) => set('tipo', e.target.value)}>
                  {['Empresa', 'ONG / Associação', 'Órgão público', 'Fundação', 'Cooperativa', 'Outro'].map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div><label>Área de atuação</label><input value={dados.area} onChange={(e) => set('area', e.target.value)} placeholder="Ex.: Varejo de alimentos" /></div>
            </div>
          </div>

          <div className="card" style={{ display: 'grid', gap: 12 }}>
            <strong>Contato e localização</strong>
            <div className="grid-2">
              <div><label><Globe size={12} /> Site</label><input value={dados.site} onChange={(e) => set('site', e.target.value)} placeholder="https://" /></div>
              <div><label><Mail size={12} /> E-mail institucional</label><input value={dados.email} onChange={(e) => set('email', e.target.value)} /></div>
            </div>
            <div className="grid-2">
              <div><label><Phone size={12} /> Telefone</label><input value={dados.telefone} onChange={(e) => set('telefone', e.target.value)} /></div>
              <div><label><MapPin size={12} /> Endereço</label><input value={dados.endereco} onChange={(e) => set('endereco', e.target.value)} /></div>
            </div>
            <div className="grid-2">
              <div><label>Município</label><input value={dados.municipio} onChange={(e) => set('municipio', e.target.value)} /></div>
              <div><label>UF</label><input value={dados.uf} onChange={(e) => set('uf', e.target.value)} maxLength={2} /></div>
            </div>
            <div className="grid-3">
              <div><label><Instagram size={12} /> Instagram</label><input value={dados.redes.instagram} onChange={(e) => setRede('instagram', e.target.value)} placeholder="@perfil" /></div>
              <div><label><Facebook size={12} /> Facebook</label><input value={dados.redes.facebook} onChange={(e) => setRede('facebook', e.target.value)} /></div>
              <div><label><Linkedin size={12} /> LinkedIn</label><input value={dados.redes.linkedin} onChange={(e) => setRede('linkedin', e.target.value)} /></div>
            </div>
          </div>

          <div className="card" style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <strong>Representantes (contexto institucional)</strong>
              <button className="btn btn-sm btn-outline" onClick={addRepresentante}><UserPlus size={13} /> Adicionar</button>
            </div>
            {dados.representantes.length === 0 && <div style={{ color: 'var(--gray-400)', fontSize: 13 }}>Nenhum representante. A consulta de CNPJ preenche os sócios administradores públicos automaticamente.</div>}
            {dados.representantes.map((r, i) => (
              <div key={i} className="grid-3" style={{ gap: 8, alignItems: 'end' }}>
                <div><label>Nome</label><input value={r.nome} onChange={(e) => setRepresentante(i, 'nome', e.target.value)} /></div>
                <div><label>Cargo</label><input value={r.cargo} onChange={(e) => setRepresentante(i, 'cargo', e.target.value)} /></div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'end' }}>
                  <div style={{ flex: 1 }}><label>Contato profissional</label><input value={r.contato} onChange={(e) => setRepresentante(i, 'contato', e.target.value)} /></div>
                  <button className="btn btn-sm btn-ghost" style={{ color: 'var(--red-600)' }} onClick={() => removeRepresentante(i)}><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Coluna direita: relacionamento */}
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="card" style={{ display: 'grid', gap: 10 }}>
            <strong>Status da parceria</strong>
            <select value={dados.status} onChange={(e) => set('status', e.target.value)}>
              {STATUS_RELACIONAMENTO.map((st) => <option key={st.id} value={st.id}>{st.label}</option>)}
            </select>
            <span className="badge" style={{ background: `${s.cor}22`, color: s.cor, justifySelf: 'start' }}>{s.label}</span>
            <div><label>Afinidade com a causa</label><textarea rows={3} value={dados.afinidade} onChange={(e) => set('afinidade', e.target.value)} placeholder="Por que esta organização combina com a associação?" style={{ width: '100%', resize: 'vertical' }} /></div>
          </div>

          <div className="card" style={{ display: 'grid', gap: 10 }}>
            <strong><MessageSquarePlus size={15} style={{ verticalAlign: -3 }} /> Registrar contato</strong>
            <div style={{ display: 'flex', gap: 8 }}>
              <select value={novoCont.tipo} onChange={(e) => setNovoCont((c) => ({ ...c, tipo: e.target.value }))} style={{ maxWidth: 140 }}>
                {TIPOS_CONTATO.map((t) => <option key={t}>{t}</option>)}
              </select>
              <input value={novoCont.autor} onChange={(e) => setNovoCont((c) => ({ ...c, autor: e.target.value }))} placeholder="Responsável" />
            </div>
            <textarea rows={2} value={novoCont.resumo} onChange={(e) => setNovoCont((c) => ({ ...c, resumo: e.target.value }))} placeholder="O que foi conversado / combinado…" style={{ width: '100%', resize: 'vertical' }} />
            <button className="btn btn-primary btn-sm" onClick={registrarContato} style={{ justifySelf: 'start' }}><Plus size={13} /> Adicionar ao histórico</button>
          </div>

          <div className="card" style={{ display: 'grid', gap: 8 }}>
            <strong>Histórico de contatos ({dados.contatos?.length || 0})</strong>
            {(!dados.contatos || dados.contatos.length === 0) && <div style={{ color: 'var(--gray-400)', fontSize: 13 }}>Nenhum contato registrado ainda.</div>}
            {dados.contatos?.map((c) => (
              <div key={c.id} style={{ borderLeft: '3px solid var(--gray-200)', paddingLeft: 10, position: 'relative' }}>
                <div style={{ fontSize: 12, color: 'var(--gray-400)', display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className="badge badge-gray">{c.tipo}</span>
                  {new Date(c.data).toLocaleString('pt-BR')}
                  {c.autor && <span>· {c.autor}</span>}
                  <button className="btn btn-ghost btn-sm" style={{ marginLeft: 'auto', color: 'var(--red-600)', padding: 2 }} onClick={() => removerContato(c.id)}><Trash2 size={12} /></button>
                </div>
                <div style={{ fontSize: 13, marginTop: 2 }}>{c.resumo}</div>
              </div>
            ))}
          </div>

          {dados.fontes?.length > 0 && (
            <div className="card" style={{ display: 'grid', gap: 6 }}>
              <strong style={{ fontSize: 13 }}>Fontes dos dados</strong>
              {dados.fontes.map((f, i) => (
                <div key={i} style={{ fontSize: 12, color: 'var(--gray-500)', display: 'flex', gap: 6, alignItems: 'center' }}>
                  <ExternalLink size={11} /> {f.descricao} {f.data && `· ${new Date(f.data).toLocaleDateString('pt-BR')}`}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
