import { ClipboardList, CalendarPlus, UserPlus, BookPlus, ArrowRight } from 'lucide-react'
import { useLista, useAgora } from '../hooks.js'
import { PageHeader, Avatar, Badge, Vazio, Carregando } from '../ui.jsx'
import { fmt } from '../formato.js'

const SETE_DIAS = 7 * 24 * 60 * 60 * 1000

export default function Inicio({ usuario, navegar }) {
  const agora = useAgora()
  const aulas = useLista('/aulas')
  const alunos = useLista('/alunos')
  const materiais = useLista('/materiais')
  const tutores = useLista('/tutores')
  const pedidos = useLista('/pedidos')

  const proximas = (aulas.itens ?? []).filter((a) => new Date(a.dataHora) >= agora)
  const semana = proximas.filter((a) => new Date(a.dataHora) - agora < SETE_DIAS)
  const minhas = proximas.filter((a) => a.tutor.id === usuario.id)
  const abertos = (pedidos.itens ?? []).filter((p) => p.status === 'ABERTO')
  const falha = aulas.erro || alunos.erro || materiais.erro || tutores.erro || pedidos.erro

  const indicadores = [
    { rotulo: 'Aulas nos próximos 7 dias', valor: aulas.itens ? semana.length : null, secao: 'aulas' },
    { rotulo: 'Minhas próximas aulas', valor: aulas.itens ? minhas.length : null, secao: 'aulas' },
    { rotulo: 'Alunos cadastrados', valor: alunos.itens?.length ?? null, secao: 'alunos' },
    { rotulo: 'Materiais de estudo', valor: materiais.itens?.length ?? null, secao: 'materiais' },
    { rotulo: 'Pedidos no mural', valor: pedidos.itens ? abertos.length : null, secao: 'mural' },
  ]

  const atalhos = [
    { Icone: ClipboardList, rotulo: 'Ver pedidos das famílias', secao: 'mural', semNovo: true },
    { Icone: CalendarPlus, rotulo: 'Agendar aula', secao: 'aulas' },
    { Icone: UserPlus, rotulo: 'Cadastrar aluno', secao: 'alunos' },
    { Icone: BookPlus, rotulo: 'Adicionar material', secao: 'materiais' },
  ]

  return (
    <section className="pagina">
      <PageHeader titulo="Painel" descricao={fmt.dataCompleta(agora)} />

      <div className="indicadores">
        {indicadores.map(({ rotulo, valor, secao }) => (
          <button key={rotulo} className="indicador" onClick={() => navegar(secao)}>
            <span className="indicador-valor">{valor ?? (falha ? '!' : '...')}</span>
            <span className="indicador-rotulo">{rotulo}</span>
          </button>
        ))}
      </div>

      <div className="grade-inicio">
        <section className="painel">
          <header className="painel-cabecalho">
            <h2>Próximas aulas</h2>
            <button className="link" onClick={() => navegar('aulas')}>
              Ver agenda <ArrowRight size={16} />
            </button>
          </header>
          {aulas.carregando && <Carregando />}
          {aulas.erro && <p className="erro-inline">{aulas.erro}</p>}
          {aulas.itens && proximas.length === 0 && (
            <Vazio titulo="Nenhuma aula agendada" texto="Use as ações ao lado para agendar a primeira aula de reforço." />
          )}
          <ul className="lista-compacta">
            {proximas.slice(0, 6).map((a) => (
              <li key={a.id}>
                <div className="data-bloco">
                  <b>{new Date(a.dataHora).getDate()}</b>
                  <small>{fmt.mes(a.dataHora)}</small>
                </div>
                <div className="lista-texto">
                  <b>
                    {fmt.hora(a.dataHora)} {a.disciplina}
                  </b>
                  <span>
                    {a.aluno.nome} com {a.tutor.id === usuario.id ? 'você' : a.tutor.nome}
                  </span>
                </div>
                <Badge>{a.modalidade === 'ONLINE' ? 'On-line' : 'Presencial'}</Badge>
              </li>
            ))}
          </ul>
        </section>

        <div className="coluna">
          <section className="painel">
            <header className="painel-cabecalho">
              <h2>Ações</h2>
            </header>
            <div className="atalhos">
              {atalhos.map(({ Icone, rotulo, secao, semNovo }) => (
                <button key={rotulo} className="secundario" onClick={() => navegar(secao, { novo: !semNovo })}>
                  <Icone size={18} /> {rotulo}
                </button>
              ))}
            </div>
          </section>

          <section className="painel">
            <header className="painel-cabecalho">
              <h2>Equipe de tutores</h2>
            </header>
            {tutores.carregando && <Carregando linhas={2} />}
            <ul className="lista-tutores">
              {(tutores.itens ?? []).slice(0, 8).map((t) => (
                <li key={t.id}>
                  <Avatar nome={t.nome} pequeno />
                  <span>
                    {t.nome}
                    {t.id === usuario.id && <small> (você)</small>}
                  </span>
                </li>
              ))}
            </ul>
            {tutores.itens?.length > 8 && <p className="mudo">e mais {tutores.itens.length - 8} tutores</p>}
          </section>
        </div>
      </div>
    </section>
  )
}
