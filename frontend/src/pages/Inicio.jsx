import { CalendarDays, CalendarPlus, UserPlus, BookPlus, GraduationCap, BookOpen, Users, ArrowRight, Video, MapPin } from 'lucide-react'
import { useLista, useAgora } from '../hooks.js'
import { PageHeader, Avatar, Badge, Vazio, Carregando } from '../ui.jsx'
import { fmt, saudacao } from '../formato.js'

const SETE_DIAS = 7 * 24 * 60 * 60 * 1000

export default function Inicio({ usuario, navegar }) {
  const agora = useAgora()
  const aulas = useLista('/aulas')
  const alunos = useLista('/alunos')
  const materiais = useLista('/materiais')
  const tutores = useLista('/tutores')

  const proximas = (aulas.itens ?? []).filter((a) => new Date(a.dataHora) >= agora)
  const semana = proximas.filter((a) => new Date(a.dataHora) - agora < SETE_DIAS)
  const minhas = proximas.filter((a) => a.tutor.id === usuario.id)

  const indicadores = [
    { Icone: CalendarDays, rotulo: 'Aulas nos próximos 7 dias', valor: aulas.itens ? semana.length : null, secao: 'aulas' },
    { Icone: Users, rotulo: 'Minhas próximas aulas', valor: aulas.itens ? minhas.length : null, secao: 'aulas' },
    { Icone: GraduationCap, rotulo: 'Alunos cadastrados', valor: alunos.itens?.length ?? null, secao: 'alunos' },
    { Icone: BookOpen, rotulo: 'Materiais de estudo', valor: materiais.itens?.length ?? null, secao: 'materiais' },
  ]

  const atalhos = [
    { Icone: CalendarPlus, rotulo: 'Agendar aula', secao: 'aulas' },
    { Icone: UserPlus, rotulo: 'Cadastrar aluno', secao: 'alunos' },
    { Icone: BookPlus, rotulo: 'Adicionar material', secao: 'materiais' },
  ]

  return (
    <section className="pagina">
      <PageHeader titulo={`${saudacao(agora)}, ${usuario.nome.split(' ')[0]}`} descricao={fmt.dataCompleta(agora)} />

      <div className="indicadores">
        {indicadores.map(({ Icone, rotulo, valor, secao }) => (
          <button key={rotulo} className="indicador" onClick={() => navegar(secao)}>
            <span className="indicador-icone">
              <Icone size={22} />
            </span>
            <span className="indicador-valor">{valor ?? (aulas.erro || alunos.erro || materiais.erro ? '!' : '...')}</span>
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
            <Vazio icone={CalendarDays} titulo="Nenhuma aula agendada" texto="Use as ações rápidas para agendar a primeira aula de reforço." />
          )}
          <ul className="lista-compacta">
            {proximas.slice(0, 5).map((a) => (
              <li key={a.id}>
                <div className="data-bloco">
                  <b>{new Date(a.dataHora).getDate()}</b>
                  <small>{fmt.mes(a.dataHora)}</small>
                </div>
                <div className="lista-texto">
                  <b>{a.disciplina}</b>
                  <span>
                    {fmt.hora(a.dataHora)} com {a.aluno.nome}
                  </span>
                  <small>Tutor: {a.tutor.id === usuario.id ? 'você' : a.tutor.nome}</small>
                </div>
                <Badge cor={a.modalidade === 'ONLINE' ? '' : 'verde'}>
                  {a.modalidade === 'ONLINE' ? <Video size={13} /> : <MapPin size={13} />}
                  {a.modalidade === 'ONLINE' ? 'On-line' : 'Presencial'}
                </Badge>
              </li>
            ))}
          </ul>
        </section>

        <div className="coluna">
          <section className="painel">
            <header className="painel-cabecalho">
              <h2>Ações rápidas</h2>
            </header>
            <div className="atalhos">
              {atalhos.map(({ Icone, rotulo, secao }) => (
                <button key={rotulo} onClick={() => navegar(secao, { novo: true })}>
                  <Icone size={18} /> {rotulo}
                </button>
              ))}
            </div>
          </section>

          <section className="painel">
            <header className="painel-cabecalho">
              <h2>Equipe de tutores</h2>
              {tutores.itens && <Badge>{tutores.itens.length}</Badge>}
            </header>
            {tutores.carregando && <Carregando linhas={2} />}
            <ul className="lista-tutores">
              {(tutores.itens ?? []).slice(0, 6).map((t) => (
                <li key={t.id}>
                  <Avatar nome={t.nome} pequeno />
                  <span>
                    {t.nome}
                    {t.id === usuario.id && <small> (você)</small>}
                  </span>
                </li>
              ))}
            </ul>
            {tutores.itens?.length > 6 && <p className="mudo">e mais {tutores.itens.length - 6} tutores</p>}
          </section>
        </div>
      </div>
    </section>
  )
}
