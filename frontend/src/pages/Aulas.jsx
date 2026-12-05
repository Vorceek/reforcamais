import { useState } from 'react'
import { CalendarDays, CalendarPlus, Pencil, Trash2, Video, MapPin, ExternalLink } from 'lucide-react'
import { api } from '../api.js'
import { useLista, useAgora, mensagemErro } from '../hooks.js'
import { PageHeader, Modal, Badge, Vazio, Carregando } from '../ui.jsx'
import { confirmar, avisar } from '../avisos.js'
import { fmt, chaveDia, paraInputLocal, ehLink } from '../formato.js'

const VAZIO = { alunoId: '', disciplina: '', dataHora: '', modalidade: 'PRESENCIAL', local: '' }

export default function Aulas({ usuario, abrirNovo }) {
  const agora = useAgora()
  const { itens, erro, carregando, recarregar } = useLista('/aulas')
  const { itens: alunos } = useLista('/alunos')
  const [periodo, setPeriodo] = useState('proximas')
  const [somenteMinhas, setSomenteMinhas] = useState(false)
  const [modal, setModal] = useState(() => (abrirNovo ? { form: VAZIO } : null)) // { id?, form }
  const [erroForm, setErroForm] = useState('')
  const [salvando, setSalvando] = useState(false)

  const abrir = (aula) => {
    setErroForm('')
    setModal(
      aula
        ? {
            id: aula.id,
            form: {
              alunoId: aula.aluno.id,
              disciplina: aula.disciplina,
              dataHora: paraInputLocal(aula.dataHora),
              modalidade: aula.modalidade,
              local: aula.local ?? '',
            },
          }
        : { form: VAZIO },
    )
  }


  const campo = (k) => ({
    value: modal.form[k] ?? '',
    onChange: (e) => setModal({ ...modal, form: { ...modal.form, [k]: e.target.value } }),
  })

  const filtradas = (itens ?? []).filter((a) => {
    const futura = new Date(a.dataHora) >= agora
    if (periodo === 'proximas' ? !futura : futura) return false
    return !somenteMinhas || a.tutor.id === usuario.id
  })
  if (periodo === 'realizadas') filtradas.reverse()

  const grupos = []
  for (const a of filtradas) {
    const chave = chaveDia(a.dataHora)
    const ultimo = grupos[grupos.length - 1]
    if (ultimo && ultimo.chave === chave) ultimo.aulas.push(a)
    else grupos.push({ chave, data: a.dataHora, aulas: [a] })
  }
  const hoje = chaveDia(agora)

  async function salvar(e) {
    e.preventDefault()
    setSalvando(true)
    try {
      const body = { ...modal.form, alunoId: Number(modal.form.alunoId), dataHora: new Date(modal.form.dataHora).toISOString() }
      await api(modal.id ? `/aulas/${modal.id}` : '/aulas', { method: modal.id ? 'PUT' : 'POST', body })
      avisar(modal.id ? 'Aula atualizada.' : 'Aula agendada.')
      setModal(null)
      recarregar()
    } catch (e) {
      setErroForm(mensagemErro(e))
    } finally {
      setSalvando(false)
    }
  }

  async function excluir(a) {
    const ok = await confirmar({
      titulo: 'Cancelar aula?',
      texto: `A aula de ${a.disciplina} com ${a.aluno.nome} em ${fmt.dataHora(a.dataHora)} será removida da agenda.`,
      confirmarTexto: 'Cancelar aula',
      perigo: true,
    })
    if (!ok) return
    try {
      await api(`/aulas/${a.id}`, { method: 'DELETE' })
      avisar('Aula cancelada.')
      recarregar()
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  return (
    <section className="pagina">
      <PageHeader titulo="Agenda de aulas" descricao="Aulas de reforço agendadas pelos tutores voluntários.">
        <button onClick={() => abrir()}>
          <CalendarPlus size={18} /> Nova aula
        </button>
      </PageHeader>

      <div className="barra-filtros">
        <div className="segmentado">
          <button aria-pressed={periodo === 'proximas'} className={periodo === 'proximas' ? 'ativa' : ''} onClick={() => setPeriodo('proximas')}>
            Próximas
          </button>
          <button aria-pressed={periodo === 'realizadas'} className={periodo === 'realizadas' ? 'ativa' : ''} onClick={() => setPeriodo('realizadas')}>
            Realizadas
          </button>
        </div>
        <label className="alternador">
          <input type="checkbox" checked={somenteMinhas} onChange={(e) => setSomenteMinhas(e.target.checked)} />
          Somente minhas aulas
        </label>
      </div>

      {carregando && <Carregando linhas={4} />}
      {erro && <p className="erro-inline">{erro}</p>}
      {itens && grupos.length === 0 && (
        <Vazio
          icone={CalendarDays}
          titulo={periodo === 'proximas' ? 'Nenhuma aula agendada' : 'Nenhuma aula realizada'}
          texto={periodo === 'proximas' ? 'As próximas aulas de reforço aparecerão aqui.' : 'As aulas já realizadas ficam registradas nesta lista.'}
        >
          {periodo === 'proximas' && (
            <button onClick={() => abrir()}>
              <CalendarPlus size={18} /> Agendar aula
            </button>
          )}
        </Vazio>
      )}

      {grupos.map((g) => (
        <section key={g.chave} className="agenda-dia">
          <h2 className="agenda-data">
            {fmt.dia(g.data)}
            {g.chave === hoje && <Badge cor="amarelo">Hoje</Badge>}
          </h2>
          <ul className="agenda-lista">
            {g.aulas.map((a) => {
              const minha = a.tutor.id === usuario.id
              const online = a.modalidade === 'ONLINE'
              return (
                <li key={a.id} className={`agenda-item ${minha ? 'minha' : ''}`}>
                  <div className="agenda-hora">{fmt.hora(a.dataHora)}</div>
                  <div className="agenda-info">
                    <div className="agenda-titulo">
                      <b>{a.disciplina}</b>
                      <Badge cor={online ? '' : 'verde'}>
                        {online ? <Video size={13} /> : <MapPin size={13} />}
                        {online ? 'On-line' : 'Presencial'}
                      </Badge>
                    </div>
                    <div className="agenda-meta">
                      <span>
                        Aluno: <b>{a.aluno.nome}</b>
                      </span>
                      <span>Tutor: {minha ? 'você' : a.tutor.nome}</span>
                      {a.local &&
                        (ehLink(a.local) ? (
                          <a href={a.local} target="_blank" rel="noopener noreferrer">
                            <ExternalLink size={14} /> Entrar na chamada
                          </a>
                        ) : (
                          <span>
                            <MapPin size={14} /> {a.local}
                          </span>
                        ))}
                    </div>
                  </div>
                  {minha && (
                    <div className="agenda-acoes">
                      <button className="icone" aria-label="Editar aula" title="Editar" onClick={() => abrir(a)}>
                        <Pencil size={18} />
                      </button>
                      <button className="icone perigo" aria-label="Cancelar aula" title="Cancelar aula" onClick={() => excluir(a)}>
                        <Trash2 size={18} />
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      <Modal
        aberto={!!modal}
        titulo={modal?.id ? 'Editar aula' : 'Agendar aula de reforço'}
        descricao="A aula fica visível para toda a equipe de tutores."
        onFechar={() => setModal(null)}
      >
        {modal && (
          <form onSubmit={salvar}>
            {alunos?.length === 0 && <p className="dica-alerta">Cadastre um aluno na seção Alunos antes de agendar.</p>}
            <div className="campos">
              <label>
                Aluno
                <select required autoFocus {...campo('alunoId')}>
                  <option value="">Selecione...</option>
                  {alunos?.map((al) => (
                    <option key={al.id} value={al.id}>
                      {al.nome}
                    </option>
                  ))}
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
                {modal.form.modalidade === 'ONLINE' ? 'Link da chamada' : 'Local (endereço ou espaço comunitário)'}
                <input
                  type={modal.form.modalidade === 'ONLINE' ? 'url' : 'text'}
                  placeholder={modal.form.modalidade === 'ONLINE' ? 'https://' : ''}
                  {...campo('local')}
                />
              </label>
            </div>
            {erroForm && (
              <p className="erro-inline" role="alert">
                {erroForm}
              </p>
            )}
            <div className="modal-rodape">
              <button type="button" className="secundario" onClick={() => setModal(null)}>
                Cancelar
              </button>
              <button type="submit" disabled={salvando}>
                {salvando ? 'Salvando...' : modal.id ? 'Salvar alterações' : 'Agendar aula'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  )
}
