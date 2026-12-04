import { useState } from 'react'
import { api } from '../api.js'
import { useLista, mensagemErro } from '../hooks.js'

const VAZIO = { titulo: '', disciplina: '', link: '' }

export default function Materiais() {
  const [filtro, setFiltro] = useState('')
  const { itens: todos, erro, recarregar } = useLista('/materiais')
  const [form, setForm] = useState(VAZIO)
  const [editando, setEditando] = useState(null)
  const [erroForm, setErroForm] = useState('')

  const campo = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) })
  const disciplinas = [...new Set((todos ?? []).map((m) => m.disciplina))].sort()
  // Filtro feito no navegador (lista pequena); a API também aceita ?disciplina= se a lista crescer.
  // Se a disciplina filtrada deixar de existir (editada/excluída), volta a mostrar todas.
  const filtroAtivo = disciplinas.includes(filtro) ? filtro : ''
  const itens = filtroAtivo ? todos?.filter((m) => m.disciplina === filtroAtivo) : todos

  async function salvar(e) {
    e.preventDefault()
    try {
      await api(editando ? `/materiais/${editando}` : '/materiais', { method: editando ? 'PUT' : 'POST', body: form })
      setForm(VAZIO)
      setEditando(null)
      setErroForm('')
      recarregar()
    } catch (e) {
      setErroForm(mensagemErro(e))
    }
  }

  async function excluir(m) {
    if (!confirm(`Excluir o material "${m.titulo}"?`)) return
    try {
      await api(`/materiais/${m.id}`, { method: 'DELETE' })
      recarregar()
    } catch (e) {
      alert(e.message)
    }
  }

  return (
    <section className="tela">
      <form className="painel" onSubmit={salvar}>
        <h2>{editando ? 'Editar material' : 'Novo material de estudo'}</h2>
        <div className="campos">
          <label>
            Título
            <input required {...campo('titulo')} />
          </label>
          <label>
            Disciplina
            <input required list="disciplinas" {...campo('disciplina')} />
          </label>
          <label className="largo">
            Link (PDF, vídeo, exercício)
            <input type="url" required placeholder="https://" {...campo('link')} />
          </label>
        </div>
        <datalist id="disciplinas">
          {disciplinas.map((d) => <option key={d} value={d} />)}
        </datalist>
        {erroForm && <p className="erro" role="alert">{erroForm}</p>}
        <div className="acoes">
          <button>{editando ? 'Salvar alterações' : 'Adicionar material'}</button>
          {editando && (
            <button type="button" className="secundario" onClick={() => { setEditando(null); setForm(VAZIO) }}>
              Cancelar
            </button>
          )}
        </div>
      </form>

      <div className="titulo-lista">
        <h2>Materiais</h2>
        <label className="filtro">
          Disciplina
          <select value={filtroAtivo} onChange={(e) => setFiltro(e.target.value)}>
            <option value="">Todas</option>
            {disciplinas.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
      </div>
      {erro && <p className="erro">{erro}</p>}
      {itens?.length === 0 && <p className="vazio">Nenhum material encontrado.</p>}
      <ul className="cards">
        {itens?.map((m) => (
          <li key={m.id} className="card">
            <span className="etiqueta">{m.disciplina}</span>
            <h3>{m.titulo}</h3>
            <a href={m.link} target="_blank" rel="noopener noreferrer">
              Abrir material ↗
            </a>
            <div className="acoes">
              <button
                className="secundario"
                onClick={() => { setEditando(m.id); setForm({ titulo: m.titulo, disciplina: m.disciplina, link: m.link }); scrollTo(0, 0) }}
              >
                Editar
              </button>
              <button className="perigo" onClick={() => excluir(m)}>
                Excluir
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
