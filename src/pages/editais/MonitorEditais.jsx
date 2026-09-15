import { useEffect, useMemo, useState } from 'react'
import {
  Radar, Rss, Globe, Plus, RefreshCw, Trash2, ExternalLink, CheckCheck,
  Archive, BellRing, Loader2, AlertCircle, Play, Pencil, X,
} from 'lucide-react'
import { editaisApi } from './editaisApi'

const FONTE_VAZIA = { nome: '', url: '', tipo: 'PAGINA', palavrasChave: '', ativa: true }

function formatarData(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export default function MonitorEditais() {
  const [aba, setAba] = useState('novidades')
  const [achados, setAchados] = useState([])
  const [fontes, setFontes] = useState([])
  const [resumo, setResumo] = useState({ naoLidos: 0, fontesAtivas: 0 })
  const [carregando, setCarregando] = useState(true)
  const [verificando, setVerificando] = useState(false)
  const [erro, setErro] = useState('')
  const [form, setForm] = useState(null) // fonte em edição/criação
  const [salvando, setSalvando] = useState(false)

  const carregar = () => {
    setCarregando(true)
    Promise.all([editaisApi.achados(), editaisApi.listarFontes(), editaisApi.resumo()])
      .then(([a, f, r]) => { setAchados(a); setFontes(f); setResumo(r) })
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false))
  }

  useEffect(carregar, [])

  const verificarAgora = () => {
    setVerificando(true)
    setErro('')
    editaisApi.verificarTodas()
      .then(() => carregar())
      .catch((e) => setErro(e.message))
      .finally(() => setVerificando(false))
  }

  const marcar = (achado, dados) => {
    setAchados((atuais) => atuais.map((a) => (a.id === achado.id ? { ...a, ...dados } : a)).filter((a) => !a.arquivado))
    editaisApi.marcarAchado(achado.id, dados).then(() => editaisApi.resumo().then(setResumo)).catch(() => {})
  }

  const salvarFonte = () => {
    if (!form.nome.trim() || !form.url.trim()) { setErro('Nome e URL são obrigatórios.'); return }
    setSalvando(true)
    const acao = form.id ? editaisApi.atualizarFonte(form.id, form) : editaisApi.criarFonte(form)
    acao.then(() => { setForm(null); carregar() }).catch((e) => setErro(e.message)).finally(() => setSalvando(false))
  }

  const excluirFonte = (fonte) => {
    if (!window.confirm(`Excluir a fonte "${fonte.nome}" e seus achados?`)) return
    editaisApi.excluirFonte(fonte.id).then(carregar).catch((e) => setErro(e.message))
  }

  const [verificandoId, setVerificandoId] = useState('')
  const verificarUma = (fonte) => {
    setVerificandoId(fonte.id)
    editaisApi.verificarFonte(fonte.id).then(carregar).catch((e) => setErro(e.message)).finally(() => setVerificandoId(''))
  }

  const naoLidos = useMemo(() => achados.filter((a) => !a.lido).length, [achados])

  return (
    <div className="mod-captacao animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Monitor de editais</h1>
          <p className="page-subtitle">Acompanha automaticamente sites e feeds e avisa sobre novas oportunidades</p>
        </div>
        <button className="btn btn-primary" onClick={verificarAgora} disabled={verificando}>
          {verificando ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Verificar agora
        </button>
      </div>

      {erro && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: 10, padding: '10px 14px', marginBottom: 14, fontSize: 13, display: 'flex', gap: 8, alignItems: 'center' }}>
          <AlertCircle size={15} /> {erro}
          <button className="btn btn-ghost" style={{ marginLeft: 'auto', fontSize: 12 }} onClick={() => setErro('')}>Fechar</button>
        </div>
      )}

      <div className="grid-3" style={{ marginBottom: 18 }}>
        <div className="stat-card mod-captacao"><div className="stat-icon"><BellRing size={20} /></div><div><div className="stat-label">Novidades não lidas</div><div className="stat-value">{resumo.naoLidos}</div></div></div>
        <div className="stat-card mod-dashboard"><div className="stat-icon"><Radar size={20} /></div><div><div className="stat-label">Fontes monitoradas</div><div className="stat-value">{resumo.fontesAtivas}</div></div></div>
        <div className="stat-card mod-projetos"><div className="stat-icon"><CheckCheck size={20} /></div><div><div className="stat-label">Total de achados</div><div className="stat-value">{achados.length}</div></div></div>
      </div>

      <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--gray-100)', marginBottom: 16 }}>
        {[
          { id: 'novidades', label: `Novidades${naoLidos ? ` · ${naoLidos}` : ''}`, icone: BellRing },
          { id: 'fontes', label: `Fontes (${fontes.length})`, icone: Radar },
        ].map((t) => (
          <button key={t.id} onClick={() => setAba(t.id)} className="btn btn-ghost"
            style={{ gap: 7, borderRadius: 0, borderBottom: aba === t.id ? '2px solid var(--blue-600, #2563eb)' : '2px solid transparent', fontWeight: aba === t.id ? 700 : 500, color: aba === t.id ? 'var(--blue-600, #2563eb)' : 'var(--gray-500)' }}>
            <t.icone size={15} /> {t.label}
          </button>
        ))}
      </div>

      {carregando && <div style={{ display: 'grid', placeItems: 'center', padding: 40, color: 'var(--gray-400)' }}><Loader2 className="animate-spin" /></div>}

      {/* ══════════ NOVIDADES ══════════ */}
      {!carregando && aba === 'novidades' && (
        <div style={{ display: 'grid', gap: 10 }}>
          {achados.length === 0 && (
            <div className="card" style={{ textAlign: 'center', color: 'var(--gray-400)', padding: 30 }}>
              Nenhuma novidade ainda. Cadastre fontes na aba “Fontes” e clique em “Verificar agora”.
            </div>
          )}
          {achados.map((a) => (
            <div key={a.id} className="card" style={{ display: 'flex', gap: 12, alignItems: 'flex-start', borderLeft: a.lido ? '3px solid var(--gray-200)' : '3px solid var(--blue-500, #3b82f6)' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  {!a.lido && <span className="badge badge-blue">Novo</span>}
                  <span className="badge badge-gray">{a.fonte_nome}</span>
                  <span style={{ fontSize: 12, color: 'var(--gray-400)' }}>{formatarData(a.detectado_em)}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 15, marginTop: 6 }}>{a.titulo}</div>
                {a.resumo && <div style={{ fontSize: 13, color: 'var(--gray-500)', marginTop: 4 }}>{a.resumo}</div>}
                <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                  {a.link && <a href={a.link} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline"><ExternalLink size={13} /> Abrir</a>}
                  {!a.lido && <button className="btn btn-sm btn-ghost" onClick={() => marcar(a, { lido: true })}><CheckCheck size={13} /> Marcar como lido</button>}
                  <button className="btn btn-sm btn-ghost" style={{ color: 'var(--gray-500)' }} onClick={() => marcar(a, { arquivado: true })}><Archive size={13} /> Arquivar</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ══════════ FONTES ══════════ */}
      {!carregando && aba === 'fontes' && (
        <div style={{ display: 'grid', gap: 12 }}>
          <div>
            <button className="btn btn-primary" onClick={() => setForm({ ...FONTE_VAZIA })}><Plus size={15} /> Nova fonte</button>
          </div>

          {fontes.length === 0 && (
            <div className="card" style={{ textAlign: 'center', color: 'var(--gray-400)', padding: 30 }}>
              Nenhuma fonte cadastrada. Adicione os sites e feeds que você acompanha hoje.
            </div>
          )}

          {fontes.map((f) => (
            <div key={f.id} className="card" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <div style={{ color: f.tipo === 'RSS' ? 'var(--orange-500, #f97316)' : 'var(--gray-400)' }}>
                {f.tipo === 'RSS' ? <Rss size={18} /> : <Globe size={18} />}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, display: 'flex', gap: 8, alignItems: 'center' }}>
                  {f.nome}
                  {!f.ativa && <span className="badge badge-gray">Pausada</span>}
                </div>
                <div style={{ fontSize: 12, color: 'var(--gray-400)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.url}</div>
                <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 2 }}>
                  {f.palavras_chave ? `Palavras-chave: ${f.palavras_chave}` : 'Sem filtro de palavras-chave'}
                  {f.ultima_verificacao && ` · última checagem ${formatarData(f.ultima_verificacao)}`}
                  {f.ultimo_status && f.ultimo_status !== 'ok' && <span style={{ color: 'var(--red-600)' }}> · {f.ultimo_status}</span>}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-sm btn-outline" onClick={() => verificarUma(f)} disabled={verificandoId === f.id}>
                  {verificandoId === f.id ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />} Verificar
                </button>
                <button className="btn btn-sm btn-ghost" onClick={() => setForm({ id: f.id, nome: f.nome, url: f.url, tipo: f.tipo, palavrasChave: f.palavras_chave, ativa: f.ativa })}><Pencil size={13} /></button>
                <button className="btn btn-sm btn-ghost" style={{ color: 'var(--red-600)' }} onClick={() => excluirFonte(f)}><Trash2 size={13} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ══════════ FORM DE FONTE ══════════ */}
      {form && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(17,24,39,.45)', display: 'grid', placeItems: 'center', zIndex: 60, padding: 16 }}>
          <div className="card" style={{ width: 'min(560px, 100%)', display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <Radar size={16} /> {form.id ? 'Editar fonte' : 'Nova fonte'}
              <button className="btn btn-ghost" style={{ marginLeft: 'auto' }} onClick={() => setForm(null)}><X size={16} /></button>
            </div>
            <div><label>Nome da fonte</label><input value={form.nome} onChange={(e) => setForm((s) => ({ ...s, nome: e.target.value }))} placeholder="Ex.: Portal Fundo Estadual de Cultura" /></div>
            <div><label>URL (página ou feed RSS)</label><input value={form.url} onChange={(e) => setForm((s) => ({ ...s, url: e.target.value }))} placeholder="https://..." /></div>
            <div className="grid-2">
              <div>
                <label>Tipo de monitoramento</label>
                <select value={form.tipo} onChange={(e) => setForm((s) => ({ ...s, tipo: e.target.value }))}>
                  <option value="PAGINA">Página web (qualquer site)</option>
                  <option value="RSS">Feed RSS (mais preciso)</option>
                </select>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 8 }}>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 500 }}>
                  <input type="checkbox" checked={form.ativa} onChange={(e) => setForm((s) => ({ ...s, ativa: e.target.checked }))} /> Ativa
                </label>
              </div>
            </div>
            <div>
              <label>Palavras-chave (separadas por vírgula)</label>
              <input value={form.palavrasChave} onChange={(e) => setForm((s) => ({ ...s, palavrasChave: e.target.value }))} placeholder="edital, chamamento, fomento, seleção" />
              <div style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 4 }}>Só avisa quando o conteúdo novo contiver ao menos uma destas palavras. Em branco = avisa qualquer novidade.</div>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn btn-outline" onClick={() => setForm(null)} disabled={salvando}>Cancelar</button>
              <button className="btn btn-primary" onClick={salvarFonte} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar fonte'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
