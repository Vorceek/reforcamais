import { useState } from 'react'
import { ClipboardList, MapPin, ExternalLink, XCircle, CalendarCheck } from 'lucide-react'
import { api } from '../api.js'
import { useLista, useAgora, mensagemErro } from '../hooks.js'
import { PageHeader, Modal, Badge, Vazio, Carregando } from '../ui.jsx'
import { confirmar, avisar } from '../avisos.js'
import { fmt, ehLink } from '../formato.js'

const MODALIDADE = { PRESENCIAL: 'Presencial', ONLINE: 'On-line', QUALQUER: 'Presencial ou on-line' }

// Status mostrado para a família: "Realizada" é derivado da data da aula.
function situacao(p, agora) {
  if (p.status === 'CANCELADO') return { rotulo: 'Cancelado', cor: '' }
  if (p.status === 'ABERTO') return { rotulo: 'Aguardando tutor', cor: 'amarelo' }
  if (p.aula && new Date(p.aula.dataHora) < agora) return { rotulo: 'Realizada', cor: '' }
  return { rotulo: 'Aula marcada', cor: 'verde' }
}

function LocalDaAula({ aula }) {
  if (!aula?.local) return null
  return ehLink(aula.local) ? (
    <a href={aula.local} target="_blank" rel="noopener noreferrer">
      <ExternalLink size={14} /> Entrar na chamada
    </a>
  ) : (
    <span>
      <MapPin size={14} /> {aula.local}
    </span>
  )
}

// ---------- Tutor: mural de pedidos ----------
function Mural({ usuario, navegar }) {
  const agora = useAgora()
  const { itens, erro, carregando, recarregar } = useLista('/pedidos')
  const [aba, setAba] = useState('abertos')
  const [disciplina, setDisciplina] = useState('')
  const [modalidade, setModalidade] = useState('')
  const [modal, setModal] = useState(null) // { pedido, form }
  const [erroForm, setErroForm] = useState('')
  const [salvando, setSalvando] = useState(false)

  const abertos = (itens ?? []).filter((p) => p.status === 'ABERTO')
  const meus = (itens ?? []).filter((p) => p.tutorId === usuario.id && p.status === 'ACEITO')
  const disciplinas = [...new Set(abertos.map((p) => p.disciplina))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const filtrados = abertos.filter(
    (p) => (!disciplina || p.disciplina === disciplina) && (!modalidade || p.modalidadeAceita === modalidade || p.modalidadeAceita === 'QUALQUER'),
  )
  const lista = aba === 'abertos' ? filtrados : meus

  const abrir = (pedido) => {
    setErroForm('')
    const modalidadeInicial = pedido.modalidadeAceita === 'QUALQUER' ? 'PRESENCIAL' : pedido.modalidadeAceita
    setModal({ pedido, form: { dataHora: '', modalidade: modalidadeInicial, local: '' } })
  }
  const campo = (k) => ({
    value: modal.form[k],
    onChange: (e) => setModal({ ...modal, form: { ...modal.form, [k]: e.target.value } }),
  })

  async function aceitar(e) {
    e.preventDefault()
    setSalvando(true)
    try {
      await api(`/pedidos/${modal.pedido.id}/aceitar`, {
        method: 'POST',
        body: { ...modal.form, dataHora: new Date(modal.form.dataHora).toISOString() },
      })
      avisar('Pedido aceito. A aula já está na sua agenda.')
      setModal(null)
      recarregar()
    } catch (e) {
      if (e.status === 409) {
        avisar(e.message, 'erro')
        setModal(null)
        recarregar()
      } else setErroForm(mensagemErro(e))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="pagina">
      <PageHeader titulo="Mural de pedidos" descricao="Famílias pedindo reforço. Aceite um pedido para criar a aula na agenda." />

      <div className="barra-filtros">
        <div className="segmentado">
          <button aria-pressed={aba === 'abertos'} className={aba === 'abertos' ? 'ativa' : ''} onClick={() => setAba('abertos')}>
            Abertos ({abertos.length})
          </button>
          <button aria-pressed={aba === 'meus'} className={aba === 'meus' ? 'ativa' : ''} onClick={() => setAba('meus')}>
            Aceitos por mim ({meus.length})
          </button>
        </div>
        {aba === 'abertos' && (
          <>
            <label className="filtro">
              Disciplina
              <select value={disciplinas.includes(disciplina) ? disciplina : ''} onChange={(e) => setDisciplina(e.target.value)}>
                <option value="">Todas</option>
                {disciplinas.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label className="filtro">
              Modalidade
              <select value={modalidade} onChange={(e) => setModalidade(e.target.value)}>
                <option value="">Todas</option>
                <option value="PRESENCIAL">Presencial</option>
                <option value="ONLINE">On-line</option>
              </select>
            </label>
          </>
        )}
      </div>

      {carregando && <Carregando linhas={3} />}
      {erro && <p className="erro-inline">{erro}</p>}
      {itens && lista.length === 0 && (
        <Vazio
          titulo={aba === 'abertos' ? 'Nenhum pedido aberto' : 'Você ainda não aceitou pedidos'}
          texto={aba === 'abertos' ? 'Quando uma família pedir reforço, o pedido aparece aqui.' : 'Os pedidos que você aceitar ficam listados aqui, com a aula marcada.'}
        />
      )}

      <ul className="agenda-lista">
        {lista.map((p) => (
          <li key={p.id} className={`agenda-item ${p.tutorId === usuario.id ? 'minha' : ''}`}>
            <div className="agenda-info">
              <div className="agenda-titulo">
                <b>{p.disciplina}</b>
                <Badge>{MODALIDADE[p.modalidadeAceita]}</Badge>
                {p.aluno.serie && <Badge>{p.aluno.serie}</Badge>}
                {p.status !== 'ABERTO' && <Badge cor={situacao(p, agora).cor}>{situacao(p, agora).rotulo}</Badge>}
              </div>
              {p.descricao && <p>{p.descricao}</p>}
              <div className="agenda-meta">
                <span>Disponibilidade: {p.disponibilidade}</span>
                <span>Pedido em {fmt.data(p.createdAt)}</span>
                {p.aula && (
                  <>
                    <span>
                      Aula: <b>{fmt.dataHora(p.aula.dataHora)}</b> com {p.aula.aluno.nome}
                    </span>
                    <LocalDaAula aula={p.aula} />
                  </>
                )}
              </div>
            </div>
            <div className="agenda-acoes">
              {p.status === 'ABERTO' ? (
                <button onClick={() => abrir(p)}>
                  <CalendarCheck size={18} /> Aceitar
                </button>
              ) : (
                <button className="link" onClick={() => navegar('aulas')}>
                  Ver na agenda
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <Modal
        aberto={!!modal}
        titulo="Aceitar pedido"
        descricao="Ao aceitar, a aula entra na agenda e a família recebe os dados. O nome e o telefone do aluno passam a aparecer em Alunos."
        onFechar={() => setModal(null)}
      >
        {modal && (
          <form onSubmit={aceitar}>
            <p className="dica-alerta">
              {modal.pedido.disciplina}, {modal.pedido.aluno.serie || 'série não informada'}. Disponibilidade da família: {modal.pedido.disponibilidade}
            </p>
            <div className="campos">
              <label>
                Data e hora
                <input type="datetime-local" required autoFocus {...campo('dataHora')} />
              </label>
              <label>
                Modalidade
                <select {...campo('modalidade')} disabled={modal.pedido.modalidadeAceita !== 'QUALQUER'}>
                  <option value="PRESENCIAL">Presencial</option>
                  <option value="ONLINE">On-line</option>
                </select>
              </label>
              <label className="largo">
                {modal.form.modalidade === 'ONLINE' ? 'Link da chamada' : 'Local (endereço ou espaço comunitário)'}
                <input type={modal.form.modalidade === 'ONLINE' ? 'url' : 'text'} placeholder={modal.form.modalidade === 'ONLINE' ? 'https://' : ''} {...campo('local')} />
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
                {salvando ? 'Aceitando...' : 'Aceitar e agendar'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  )
}

// ---------- Família: meus pedidos ----------
const VAZIO = { alunoId: '', disciplina: '', modalidadeAceita: 'QUALQUER', disponibilidade: '', descricao: '' }

function MeusPedidos({ abrirNovo, navegar }) {
  const agora = useAgora()
  const { itens, erro, carregando, recarregar } = useLista('/pedidos')
  const { itens: alunos } = useLista('/alunos')
  const [modal, setModal] = useState(() => (abrirNovo ? { form: VAZIO } : null))
  const [erroForm, setErroForm] = useState('')
  const [salvando, setSalvando] = useState(false)

  const campo = (k) => ({
    value: modal.form[k],
    onChange: (e) => setModal({ ...modal, form: { ...modal.form, [k]: e.target.value } }),
  })
  const ativos = (itens ?? []).filter((p) => p.status !== 'CANCELADO')
  const cancelados = (itens ?? []).filter((p) => p.status === 'CANCELADO')

  async function pedir(e) {
    e.preventDefault()
    setSalvando(true)
    try {
      await api('/pedidos', { method: 'POST', body: { ...modal.form, alunoId: Number(modal.form.alunoId) } })
      avisar('Pedido enviado. Avisaremos aqui quando um tutor aceitar.')
      setModal(null)
      recarregar()
    } catch (e) {
      setErroForm(mensagemErro(e))
    } finally {
      setSalvando(false)
    }
  }

  async function cancelar(p) {
    const ok = await confirmar({
      titulo: 'Cancelar pedido?',
      texto: p.status === 'ACEITO' ? 'A aula marcada será desmarcada e o tutor deixará de vê-la na agenda.' : 'O pedido sairá do mural dos tutores.',
      confirmarTexto: 'Cancelar pedido',
      perigo: true,
    })
    if (!ok) return
    try {
      await api(`/pedidos/${p.id}/cancelar`, { method: 'POST' })
      avisar('Pedido cancelado.')
      recarregar()
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  const podeCancelar = (p) => p.status === 'ABERTO' || (p.status === 'ACEITO' && p.aula && new Date(p.aula.dataHora) > agora)

  const cartao = (p) => {
    const s = situacao(p, agora)
    return (
      <li key={p.id} className="agenda-item">
        <div className="agenda-info">
          <div className="agenda-titulo">
            <b>{p.disciplina}</b>
            <Badge cor={s.cor}>{s.rotulo}</Badge>
          </div>
          <div className="agenda-meta">
            <span>
              Aluno: <b>{p.aluno.nome}</b>
            </span>
            <span>{MODALIDADE[p.modalidadeAceita]}</span>
            <span>Pedido em {fmt.data(p.createdAt)}</span>
          </div>
          {p.status === 'ACEITO' && p.aula && (
            <div className="agenda-meta">
              <span>
                Aula: <b>{fmt.dataHora(p.aula.dataHora)}</b>
              </span>
              <span>Tutor: {p.tutor?.nome}</span>
              <span>{MODALIDADE[p.aula.modalidade]}</span>
              <LocalDaAula aula={p.aula} />
            </div>
          )}
          {p.status === 'ABERTO' && <p className="mudo">Disponibilidade informada: {p.disponibilidade}</p>}
        </div>
        {podeCancelar(p) && (
          <div className="agenda-acoes">
            <button className="icone perigo" aria-label="Cancelar pedido" title="Cancelar pedido" onClick={() => cancelar(p)}>
              <XCircle size={18} />
            </button>
          </div>
        )}
      </li>
    )
  }

  return (
    <section className="pagina">
      <PageHeader titulo="Meus pedidos" descricao="Peça uma aula de reforço e acompanhe quando um tutor voluntário aceitar.">
        <button onClick={() => { setErroForm(''); setModal({ form: VAZIO }) }}>
          <ClipboardList size={18} /> Pedir aula
        </button>
      </PageHeader>

      {carregando && <Carregando linhas={3} />}
      {erro && <p className="erro-inline">{erro}</p>}
      {itens && ativos.length === 0 && (
        <Vazio titulo="Nenhum pedido em andamento" texto="Cadastre o aluno em Meus alunos e peça a primeira aula de reforço.">
          <button onClick={() => { setErroForm(''); setModal({ form: VAZIO }) }}>
            <ClipboardList size={18} /> Pedir aula
          </button>
        </Vazio>
      )}
      <ul className="agenda-lista">{ativos.map(cartao)}</ul>
      {cancelados.length > 0 && (
        <details>
          <summary className="mudo">Pedidos cancelados ({cancelados.length})</summary>
          <ul className="agenda-lista">{cancelados.map(cartao)}</ul>
        </details>
      )}

      <Modal
        aberto={!!modal}
        titulo="Pedir aula de reforço"
        descricao="O pedido fica visível para os tutores voluntários, sem o nome nem o telefone do aluno. Quem aceitar recebe os dados para combinar a aula."
        onFechar={() => setModal(null)}
      >
        {modal && (
          <form onSubmit={pedir}>
            {alunos?.length === 0 && (
              <p className="dica-alerta">
                Cadastre o aluno antes de pedir a aula.{' '}
                <button type="button" className="link" onClick={() => navegar('alunos', { novo: true })}>
                  Cadastrar aluno
                </button>
              </p>
            )}
            <div className="campos">
              <label>
                Aluno
                <select required autoFocus {...campo('alunoId')}>
                  <option value="">Selecione...</option>
                  {alunos?.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nome}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Disciplina
                <input required placeholder="ex.: Matemática" {...campo('disciplina')} />
              </label>
              <label>
                Modalidade aceita
                <select {...campo('modalidadeAceita')}>
                  <option value="QUALQUER">Presencial ou on-line</option>
                  <option value="PRESENCIAL">Somente presencial</option>
                  <option value="ONLINE">Somente on-line</option>
                </select>
              </label>
              <label>
                Dias e horários possíveis
                <input required placeholder="ex.: terças e quintas à tarde" {...campo('disponibilidade')} />
              </label>
              <label className="largo">
                Descreva a dificuldade <small>(não informe telefone ou endereço aqui)</small>
                <input placeholder="ex.: frações e divisão, prova na próxima semana" {...campo('descricao')} />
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
                {salvando ? 'Enviando...' : 'Enviar pedido'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  )
}

export default function Pedidos({ usuario, navegar, abrirNovo }) {
  return usuario.perfil === 'RESPONSAVEL' ? <MeusPedidos abrirNovo={abrirNovo} navegar={navegar} /> : <Mural usuario={usuario} navegar={navegar} />
}

