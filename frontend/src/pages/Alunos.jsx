import { useState } from 'react'
import { api } from '../api.js'
import { useLista, mensagemErro } from '../hooks.js'

const VAZIO = { nome: '', serie: '', responsavel: '', telefoneResponsavel: '' }

export default function Alunos() {
  const { itens, erro, recarregar } = useLista('/alunos')
  const [form, setForm] = useState(VAZIO)
  const [editando, setEditando] = useState(null)
  const [erroForm, setErroForm] = useState('')

  const campo = (k) => ({ value: form[k] ?? '', onChange: (e) => setForm({ ...form, [k]: e.target.value }) })

  async function salvar(e) {
    e.preventDefault()
    try {
      await api(editando ? `/alunos/${editando}` : '/alunos', { method: editando ? 'PUT' : 'POST', body: form })
      setForm(VAZIO)
      setEditando(null)
      setErroForm('')
      recarregar()
    } catch (e) {
      setErroForm(mensagemErro(e))
    }
  }

  async function excluir(a) {
    if (!confirm(`Excluir ${a.nome}? As aulas dele também serão excluídas.`)) return
    try {
      await api(`/alunos/${a.id}`, { method: 'DELETE' })
      recarregar()
    } catch (e) {
      alert(e.message)
    }
  }

  return (
    <section className="tela">
      <form className="painel" onSubmit={salvar}>
        <h2>{editando ? 'Editar aluno' : 'Novo aluno'}</h2>
        <div className="campos">
          <label>
            Nome
            <input required {...campo('nome')} />
          </label>
          <label>
            Série / ano
            <input placeholder="ex.: 5º ano" {...campo('serie')} />
          </label>
          <label>
            Responsável
            <input {...campo('responsavel')} />
          </label>
          <label>
            Telefone do responsável
            <input type="tel" inputMode="tel" {...campo('telefoneResponsavel')} />
          </label>
        </div>
        {erroForm && <p className="erro" role="alert">{erroForm}</p>}
        <div className="acoes">
          <button>{editando ? 'Salvar alterações' : 'Cadastrar aluno'}</button>
          {editando && (
            <button type="button" className="secundario" onClick={() => { setEditando(null); setForm(VAZIO) }}>
              Cancelar
            </button>
          )}
        </div>
      </form>

      <h2>Alunos</h2>
      {erro && <p className="erro">{erro}</p>}
      {itens?.length === 0 && <p className="vazio">Nenhum aluno cadastrado ainda.</p>}
      <ul className="cards">
        {itens?.map((a) => (
          <li key={a.id} className="card">
            <h3>{a.nome}</h3>
            {a.serie && <p>{a.serie}</p>}
            {a.responsavel && (
              <p className="detalhe">
                Responsável: {a.responsavel}
                {a.telefoneResponsavel && <> · <a href={`tel:${a.telefoneResponsavel}`}>{a.telefoneResponsavel}</a></>}
              </p>
            )}
            <div className="acoes">
              <button className="secundario" onClick={() => { setEditando(a.id); setForm(a); scrollTo(0, 0) }}>
                Editar
              </button>
              <button className="perigo" onClick={() => excluir(a)}>
                Excluir
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
