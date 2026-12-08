import { useState } from 'react'
import { UserPlus, Pencil, Trash2, Search, Phone } from 'lucide-react'
import { api } from '../api.js'
import { useLista, mensagemErro } from '../hooks.js'
import { PageHeader, Modal, Avatar, Vazio, Carregando } from '../ui.jsx'
import { confirmar, avisar } from '../avisos.js'
import { normalizar } from '../formato.js'

const VAZIO = { nome: '', serie: '', responsavel: '', telefoneResponsavel: '' }

export default function Alunos({ usuario, abrirNovo }) {
  const familia = usuario.perfil === 'RESPONSAVEL'
  const { itens, erro, carregando, recarregar } = useLista('/alunos')
  const [busca, setBusca] = useState('')
  const [modal, setModal] = useState(() => (abrirNovo ? { form: VAZIO } : null)) // { id?, form }
  const [erroForm, setErroForm] = useState('')
  const [salvando, setSalvando] = useState(false)

  const abrir = (aluno) => {
    setErroForm('')
    setModal(
      aluno
        ? {
            id: aluno.id,
            form: {
              nome: aluno.nome,
              serie: aluno.serie ?? '',
              responsavel: aluno.responsavel ?? '',
              telefoneResponsavel: aluno.telefoneResponsavel ?? '',
            },
          }
        : { form: VAZIO },
    )
  }


  const campo = (k) => ({
    value: modal.form[k],
    onChange: (e) => setModal({ ...modal, form: { ...modal.form, [k]: e.target.value } }),
  })

  const filtrados = (itens ?? []).filter((a) => normalizar(a.nome).includes(normalizar(busca)))

  async function salvar(e) {
    e.preventDefault()
    setSalvando(true)
    try {
      await api(modal.id ? `/alunos/${modal.id}` : '/alunos', { method: modal.id ? 'PUT' : 'POST', body: modal.form })
      avisar(modal.id ? 'Dados do aluno atualizados.' : 'Aluno cadastrado.')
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
      titulo: `Excluir ${a.nome}?`,
      texto: 'As aulas agendadas para este aluno também serão removidas. Esta ação não pode ser desfeita.',
      confirmarTexto: 'Excluir aluno',
      perigo: true,
    })
    if (!ok) return
    try {
      await api(`/alunos/${a.id}`, { method: 'DELETE' })
      avisar('Aluno excluído.')
      recarregar()
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  return (
    <section className="pagina">
      <PageHeader
        titulo={familia ? 'Meus alunos' : 'Alunos'}
        descricao={familia ? 'Cadastre quem vai receber o reforço. Os dados só ficam visíveis para o tutor que aceitar o pedido.' : 'Estudantes atendidos pelo reforço escolar comunitário.'}
      >
        <button onClick={() => abrir()}>
          <UserPlus size={18} /> Novo aluno
        </button>
      </PageHeader>

      {carregando && <Carregando />}
      {erro && <p className="erro-inline">{erro}</p>}
      {itens?.length === 0 && (
        <Vazio titulo="Nenhum aluno cadastrado" texto={familia ? 'Cadastre o aluno para poder pedir aulas de reforço.' : 'Cadastre os alunos atendidos para poder agendar as aulas de reforço.'}>
          <button onClick={() => abrir()}>
            <UserPlus size={18} /> Cadastrar aluno
          </button>
        </Vazio>
      )}

      {itens?.length > 0 && (
        <>
          <div className="barra-filtros">
            <div className="busca">
              <Search size={18} />
              <input type="search" placeholder="Buscar pelo nome" aria-label="Buscar aluno" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </div>
            <span className="contagem">
              {filtrados.length} de {itens.length} {itens.length === 1 ? 'aluno' : 'alunos'}
            </span>
          </div>
          <div className="tabela-caixa">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Aluno</th>
                  <th>Série / ano</th>
                  <th>Responsável</th>
                  <th>Telefone</th>
                  <th className="col-acoes">
                    <span className="visualmente-oculto">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((a) => (
                  <tr key={a.id}>
                    <td className="col-principal">
                      <div className="celula-pessoa">
                        <Avatar nome={a.nome} pequeno />
                        <b>{a.nome}</b>
                      </div>
                    </td>
                    <td data-rotulo="Série / ano">{a.serie || <span className="mudo">Não informada</span>}</td>
                    <td data-rotulo="Responsável">{a.responsavel || <span className="mudo">Não informado</span>}</td>
                    <td data-rotulo="Telefone">
                      {a.telefoneResponsavel ? (
                        <a href={`tel:${a.telefoneResponsavel}`}>
                          <Phone size={14} /> {a.telefoneResponsavel}
                        </a>
                      ) : (
                        <span className="mudo">Não informado</span>
                      )}
                    </td>
                    <td className="col-acoes">
                      {!familia && a.responsavelId ? (
                        <span className="mudo">Cadastrado pela família</span>
                      ) : (
                        <>
                          <button className="icone" aria-label={`Editar ${a.nome}`} title="Editar" onClick={() => abrir(a)}>
                            <Pencil size={18} />
                          </button>
                          <button className="icone perigo" aria-label={`Excluir ${a.nome}`} title="Excluir" onClick={() => excluir(a)}>
                            <Trash2 size={18} />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {filtrados.length === 0 && (
                  <tr>
                    <td colSpan={5} className="mudo">
                      Nenhum aluno encontrado para "{busca}".
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal
        aberto={!!modal}
        titulo={modal?.id ? 'Editar aluno' : 'Novo aluno'}
        descricao={familia ? 'Informe o nome e o telefone de quem o tutor deve procurar.' : 'Os dados do responsável facilitam o contato sobre as aulas.'}
        onFechar={() => setModal(null)}
      >
        {modal && (
          <form onSubmit={salvar}>
            <div className="campos">
              <label className="largo">
                Nome do aluno
                <input required autoFocus {...campo('nome')} />
              </label>
              <label>
                Série / ano
                <input placeholder="ex.: 5º ano" {...campo('serie')} />
              </label>
              <label>
                Responsável
                <input {...campo('responsavel')} />
              </label>
              <label className="largo">
                Telefone do responsável {familia && <small>(o tutor usa para combinar a aula)</small>}
                <input type="tel" inputMode="tel" required={familia} placeholder="(00) 00000-0000" {...campo('telefoneResponsavel')} />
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
                {salvando ? 'Salvando...' : modal.id ? 'Salvar alterações' : 'Cadastrar aluno'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  )
}
