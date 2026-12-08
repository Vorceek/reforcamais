import { useState } from 'react'
import { BookPlus, Pencil, Trash2, Search, ExternalLink, FileText, Video, Link as LinkIcon } from 'lucide-react'
import { api } from '../api.js'
import { useLista, mensagemErro } from '../hooks.js'
import { PageHeader, Modal, Badge, Vazio, Carregando } from '../ui.jsx'
import { confirmar, avisar } from '../avisos.js'
import { fmt, normalizar, dominio } from '../formato.js'

const VAZIO = { titulo: '', disciplina: '', link: '' }

const iconeDoLink = (url) => {
  if (/youtube\.com|youtu\.be|vimeo\.com/i.test(url)) return Video
  if (/\.pdf($|[?#])/i.test(url)) return FileText
  return LinkIcon
}

export default function Materiais({ usuario, abrirNovo }) {
  const somenteLeitura = usuario.perfil === 'RESPONSAVEL'
  const { itens, erro, carregando, recarregar } = useLista('/materiais')
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('')
  const [modal, setModal] = useState(() => (abrirNovo ? { form: VAZIO } : null)) // { id?, form }
  const [erroForm, setErroForm] = useState('')
  const [salvando, setSalvando] = useState(false)

  const abrir = (m) => {
    setErroForm('')
    setModal(m ? { id: m.id, form: { titulo: m.titulo, disciplina: m.disciplina, link: m.link } } : { form: VAZIO })
  }


  const campo = (k) => ({
    value: modal.form[k],
    onChange: (e) => setModal({ ...modal, form: { ...modal.form, [k]: e.target.value } }),
  })

  const disciplinas = [...new Set((itens ?? []).map((m) => m.disciplina))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  // Se a disciplina filtrada deixar de existir (editada ou excluída), volta a mostrar todas.
  const filtroAtivo = disciplinas.includes(filtro) ? filtro : ''
  const filtrados = (itens ?? []).filter(
    (m) => (!filtroAtivo || m.disciplina === filtroAtivo) && normalizar(`${m.titulo} ${m.disciplina}`).includes(normalizar(busca)),
  )

  async function salvar(e) {
    e.preventDefault()
    setSalvando(true)
    try {
      await api(modal.id ? `/materiais/${modal.id}` : '/materiais', { method: modal.id ? 'PUT' : 'POST', body: modal.form })
      avisar(modal.id ? 'Material atualizado.' : 'Material adicionado.')
      setModal(null)
      recarregar()
    } catch (e) {
      setErroForm(mensagemErro(e))
    } finally {
      setSalvando(false)
    }
  }

  async function excluir(m) {
    const ok = await confirmar({
      titulo: 'Excluir material?',
      texto: `"${m.titulo}" será removido da biblioteca de materiais.`,
      confirmarTexto: 'Excluir material',
      perigo: true,
    })
    if (!ok) return
    try {
      await api(`/materiais/${m.id}`, { method: 'DELETE' })
      avisar('Material excluído.')
      recarregar()
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  return (
    <section className="pagina">
      <PageHeader titulo="Materiais de estudo" descricao="Biblioteca de conteúdos compartilhada entre os tutores.">
        {!somenteLeitura && (
          <button onClick={() => abrir()}>
            <BookPlus size={18} /> Novo material
          </button>
        )}
      </PageHeader>

      {carregando && <Carregando />}
      {erro && <p className="erro-inline">{erro}</p>}
      {itens?.length === 0 && (
        <Vazio titulo="Nenhum material cadastrado" texto={somenteLeitura ? 'Os tutores ainda não publicaram materiais.' : 'Adicione links de apostilas, vídeos e exercícios para os alunos.'}>
          {!somenteLeitura && (
            <button onClick={() => abrir()}>
              <BookPlus size={18} /> Adicionar material
            </button>
          )}
        </Vazio>
      )}

      {itens?.length > 0 && (
        <>
          <div className="barra-filtros">
            <div className="busca">
              <Search size={18} />
              <input type="search" placeholder="Buscar por título ou disciplina" aria-label="Buscar material" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </div>
            <label className="filtro">
              Disciplina
              <select value={filtroAtivo} onChange={(e) => setFiltro(e.target.value)}>
                <option value="">Todas</option>
                {disciplinas.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <span className="contagem">
              {filtrados.length} de {itens.length} {itens.length === 1 ? 'material' : 'materiais'}
            </span>
          </div>
          <div className="tabela-caixa">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Disciplina</th>
                  <th>Adicionado em</th>
                  <th className="col-acoes">
                    <span className="visualmente-oculto">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((m) => {
                  const Icone = iconeDoLink(m.link)
                  return (
                    <tr key={m.id}>
                      <td className="col-principal">
                        <div className="celula-pessoa">
                          <span className="icone-material">
                            <Icone size={18} />
                          </span>
                          <div className="celula-material">
                            <b>{m.titulo}</b>
                            <small>{dominio(m.link)}</small>
                          </div>
                        </div>
                      </td>
                      <td data-rotulo="Disciplina">
                        <Badge>{m.disciplina}</Badge>
                      </td>
                      <td data-rotulo="Adicionado em">{fmt.data(m.createdAt)}</td>
                      <td className="col-acoes">
                        <a className="botao-link" href={m.link} target="_blank" rel="noopener noreferrer">
                          <ExternalLink size={16} /> Abrir
                        </a>
                        {!somenteLeitura && (
                          <>
                            <button className="icone" aria-label={`Editar ${m.titulo}`} title="Editar" onClick={() => abrir(m)}>
                              <Pencil size={18} />
                            </button>
                            <button className="icone perigo" aria-label={`Excluir ${m.titulo}`} title="Excluir" onClick={() => excluir(m)}>
                              <Trash2 size={18} />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  )
                })}
                {filtrados.length === 0 && (
                  <tr>
                    <td colSpan={4} className="mudo">
                      Nenhum material encontrado.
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
        titulo={modal?.id ? 'Editar material' : 'Novo material de estudo'}
        descricao="Informe um link de apostila, vídeo, lista de exercícios ou página de referência."
        onFechar={() => setModal(null)}
      >
        {modal && (
          <form onSubmit={salvar}>
            <div className="campos">
              <label className="largo">
                Título
                <input required autoFocus placeholder="ex.: Lista de exercícios de frações" {...campo('titulo')} />
              </label>
              <label>
                Disciplina
                <input required list="disciplinas" placeholder="ex.: Matemática" {...campo('disciplina')} />
              </label>
              <label>
                Link
                <input type="url" required placeholder="https://" {...campo('link')} />
              </label>
            </div>
            <datalist id="disciplinas">
              {disciplinas.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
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
                {salvando ? 'Salvando...' : modal.id ? 'Salvar alterações' : 'Adicionar material'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  )
}
