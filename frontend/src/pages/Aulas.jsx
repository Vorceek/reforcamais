import { useState } from 'react'
import { api } from '../api.js'
import { useLista, mensagemErro } from '../hooks.js'

const VAZIO = { alunoId: '', disciplina: '', dataHora: '', modalidade: 'PRESENCIAL', local: '' }

// <input type="datetime-local"> trabalha com horário local sem fuso; a API guarda em UTC.
const paraInputLocal = (iso) => {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const formatar = (iso) =>
  new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export default function Aulas({ usuario }) {
  const { itens, erro, recarregar } = useLista('/aulas')
  const { itens: alunos } = useLista('/alunos')
  const [form, setForm] = useState(VAZIO)
  const [editando, setEditando] = useState(null)
  const [erroForm, setErroForm] = useState('')

  const campo = (k) => ({ value: form[k] ?? '', onChange: (e) => setForm({ ...form, [k]: e.target.value }) })
  const [agora] = useState(() => new Date())
  const proximas = itens?.filter((a) => new Date(a.dataHora) >= agora) ?? []
  const passadas = itens?.filter((a) => new Date(a.dataHora) < agora).reverse() ?? []

  async function salvar(e) {
    e.preventDefault()
    try {
      const body = { ...form, alunoId: Number(form.alunoId), dataHora: new Date(form.dataHora).toISOString() }
      await api(editando ? `/aulas/${editando}` : '/aulas', { method: editando ? 'PUT' : 'POST', body })
      setForm(VAZIO)
      setEditando(null)
      setErroForm('')
      recarregar()
    } catch (e) {
      setErroForm(mensagemErro(e))
    }
  }

  function editar(a) {
    setEditando(a.id)
    setForm({ alunoId: a.aluno.id, disciplina: a.disciplina, dataHora: paraInputLocal(a.dataHora), modalidade: a.modalidade, local: a.local })
    scrollTo(0, 0)
  }

  async function excluir(a) {
    if (!confirm(`Cancelar a aula de ${a.disciplina} com ${a.aluno.nome}?`)) return
    try {
      await api(`/aulas/${a.id}`, { method: 'DELETE' })
      recarregar()
    } catch (e) {
      alert(e.message)
    }
  }

  const cartao = (a) => {
    const minha = a.tutor.id === usuario.id
    return (
      <li key={a.id} className={`card ${minha ? 'minha' : ''}`}>
        <span className="etiqueta">{a.modalidade === 'ONLINE' ? '💻 On-line' : '🏫 Presencial'}</span>
        <h3>{a.disciplina}</h3>
        <p className="quando">{formatar(a.dataHora)}</p>
        <p>
          Aluno: <strong>{a.aluno.nome}</strong>
        </p>
        <p className="detalhe">Tutor: {minha ? 'você' : a.tutor.nome}</p>
        {a.local && (
          <p className="detalhe">
            {/^https?:\/\//i.test(a.local) ? (
              <a href={a.local} target="_blank" rel="noopener noreferrer">Entrar na chamada ↗</a>
            ) : (
              <>Local: {a.local}</>
            )}
          </p>
        )}
        {minha && (
          <div className="acoes">
            <button className="secundario" onClick={() => editar(a)}>Editar</button>
            <button className="perigo" onClick={() => excluir(a)}>Cancelar aula</button>
          </div>
        )}
      </li>
    )
  }

  return (
    <section className="tela">
      <form className="painel" onSubmit={salvar}>
        <h2>{editando ? 'Editar aula' : 'Agendar aula de reforço'}</h2>
        {alunos?.length === 0 && <p className="vazio">Cadastre um aluno na aba Alunos para agendar.</p>}
        <div className="campos">
          <label>
            Aluno
            <select required {...campo('alunoId')}>
              <option value="">Selecione...</option>
              {alunos?.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </label>
          <label>
            Disciplina
            <input required placeholder="ex.: Matemática" {...campo('disciplina')} />
          </label>
          <label>
            Data e hora
            <input type="datetime-local" required {...campo('dataHora')} />
          </label>
          <label>
            Modalidade
            <select {...campo('modalidade')}>
              <option value="PRESENCIAL">Presencial</option>
              <option value="ONLINE">On-line</option>
            </select>
          </label>
          <label className="largo">
            {form.modalidade === 'ONLINE' ? 'Link da chamada' : 'Local (endereço / espaço comunitário)'}
            <input {...campo('local')} />
          </label>
        </div>
        {erroForm && <p className="erro" role="alert">{erroForm}</p>}
        <div className="acoes">
          <button>{editando ? 'Salvar alterações' : 'Agendar'}</button>
          {editando && (
            <button type="button" className="secundario" onClick={() => { setEditando(null); setForm(VAZIO) }}>
              Cancelar
            </button>
          )}
        </div>
      </form>

      {erro && <p className="erro">{erro}</p>}
      <h2>Próximas aulas</h2>
      {itens && proximas.length === 0 && <p className="vazio">Nenhuma aula agendada.</p>}
      <ul className="cards">{proximas.map(cartao)}</ul>
      {passadas.length > 0 && (
        <>
          <h2>Aulas realizadas</h2>
          <ul className="cards passadas">{passadas.map(cartao)}</ul>
        </>
      )}
    </section>
  )
}
