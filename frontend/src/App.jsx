import { useEffect, useState } from 'react'
import { Home, CalendarDays, GraduationCap, BookOpen, ClipboardList, LogOut, Download, WifiOff, Clock } from 'lucide-react'
import { api, sessao } from './api.js'
import { Avatar, ConfirmHost, ToastHost } from './ui.jsx'
import { confirmar, avisar } from './avisos.js'
import Login from './pages/Login.jsx'
import Inicio from './pages/Inicio.jsx'
import Pedidos from './pages/Pedidos.jsx'
import Aulas from './pages/Aulas.jsx'
import Alunos from './pages/Alunos.jsx'
import Materiais from './pages/Materiais.jsx'

// Cada perfil tem as suas seções; a primeira é a tela inicial.
const SECOES = {
  TUTOR: [
    { id: 'inicio', rotulo: 'Início', Icone: Home, Tela: Inicio },
    { id: 'mural', rotulo: 'Mural', Icone: ClipboardList, Tela: Pedidos },
    { id: 'aulas', rotulo: 'Aulas', Icone: CalendarDays, Tela: Aulas },
    { id: 'alunos', rotulo: 'Alunos', Icone: GraduationCap, Tela: Alunos },
    { id: 'materiais', rotulo: 'Materiais', Icone: BookOpen, Tela: Materiais },
  ],
  RESPONSAVEL: [
    { id: 'pedidos', rotulo: 'Pedidos', Icone: ClipboardList, Tela: Pedidos },
    { id: 'alunos', rotulo: 'Meus alunos', Icone: GraduationCap, Tela: Alunos },
    { id: 'materiais', rotulo: 'Materiais', Icone: BookOpen, Tela: Materiais },
  ],
}
const perfilDe = (u) => (u?.perfil === 'RESPONSAVEL' ? 'RESPONSAVEL' : 'TUTOR')

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const atualizar = () => setOnline(navigator.onLine)
    window.addEventListener('online', atualizar)
    window.addEventListener('offline', atualizar)
    return () => {
      window.removeEventListener('online', atualizar)
      window.removeEventListener('offline', atualizar)
    }
  }, [])
  return online
}

// O plano gratuito do Render "dorme" sem uso; avisa enquanto a API acorda.
function useServidorAcordado() {
  const [acordado, setAcordado] = useState(true)
  useEffect(() => {
    const aviso = setTimeout(() => setAcordado(false), 3000)
    api('/health')
      .catch(() => {})
      .finally(() => {
        clearTimeout(aviso)
        setAcordado(true)
      })
    return () => clearTimeout(aviso)
  }, [])
  return acordado
}

// Guarda o pedido de instalação do PWA (Chrome, Edge e Android) para oferecer um botão.
function useInstalacao() {
  const [evento, setEvento] = useState(null)
  useEffect(() => {
    const guardar = (e) => {
      e.preventDefault()
      setEvento(e)
    }
    const instalado = () => setEvento(null)
    window.addEventListener('beforeinstallprompt', guardar)
    window.addEventListener('appinstalled', instalado)
    return () => {
      window.removeEventListener('beforeinstallprompt', guardar)
      window.removeEventListener('appinstalled', instalado)
    }
  }, [])
  if (!evento) return null
  return async () => {
    evento.prompt()
    await evento.userChoice
    setEvento(null) // cada evento só permite um prompt(); se foi dispensado, o navegador dispara outro depois
  }
}

export default function App() {
  const [usuario, setUsuario] = useState(() => sessao.get()?.tutor ?? null)
  const [secao, setSecao] = useState(() => SECOES[perfilDe(sessao.get()?.tutor)][0].id)
  const [novoKey, setNovoKey] = useState(0) // muda quando um atalho pede "novo registro": a página remonta com a janela aberta
  const online = useOnline()
  const acordado = useServidorAcordado()
  const instalar = useInstalacao()

  useEffect(() => {
    const expirou = () => {
      setUsuario(null)
      avisar('Sessão expirada. Entre novamente.', 'info')
    }
    window.addEventListener('sessao-expirada', expirou)
    return () => window.removeEventListener('sessao-expirada', expirou)
  }, [])

  const perfil = perfilDe(usuario)
  const secoes = SECOES[perfil]

  function navegar(id, { novo } = {}) {
    if (novo) setNovoKey((k) => k + 1)
    else if (id !== secao) setNovoKey(0) // clicar na seção atual não remonta a página
    setSecao(id)
    scrollTo(0, 0)
  }

  function entrar(conta) {
    setUsuario(conta)
    setSecao(SECOES[perfilDe(conta)][0].id)
  }

  async function sair() {
    const ok = await confirmar({
      titulo: 'Sair do portal?',
      texto: 'Os dados salvos para uso offline serão removidos deste aparelho.',
      confirmarTexto: 'Sair',
    })
    if (!ok) return
    await sessao.limpar()
    setUsuario(null)
  }

  const faixas = (
    <>
      {!online && (
        <div className="faixa offline">
          <WifiOff size={16} /> Você está offline. Mostrando os dados salvos neste aparelho.
        </div>
      )}
      {online && !acordado && (
        <div className="faixa">
          <Clock size={16} /> O servidor está iniciando. Isso pode levar alguns segundos.
        </div>
      )}
    </>
  )

  if (!usuario) {
    return (
      <>
        {faixas}
        <Login onEntrar={entrar} instalar={instalar} />
        <ToastHost />
      </>
    )
  }

  const atual = secoes.find((s) => s.id === secao) ?? secoes[0]
  const { Tela } = atual
  const papel = perfil === 'RESPONSAVEL' ? 'Responsável' : 'Tutor voluntário'

  const itensNav = (classe) =>
    secoes.map(({ id, rotulo, Icone }) => (
      <button
        key={id}
        className={`${classe} ${id === atual.id ? 'ativa' : ''}`}
        aria-current={id === atual.id ? 'page' : undefined}
        onClick={() => navegar(id)}
      >
        <Icone size={20} strokeWidth={id === atual.id ? 2.4 : 2} />
        <span>{rotulo}</span>
      </button>
    ))

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="marca">
          <img src="/logo.svg" alt="" width="38" height="38" />
          <div>
            <b>Reforça+</b>
            <small>{perfil === 'RESPONSAVEL' ? 'Portal das famílias' : 'Portal dos tutores'}</small>
          </div>
        </div>
        <nav className="sidebar-nav" aria-label="Seções">
          {itensNav('nav-item')}
        </nav>
        <div className="sidebar-rodape">
          {instalar && (
            <button className="secundario instalar" onClick={instalar}>
              <Download size={18} /> Instalar aplicativo
            </button>
          )}
          <div className="usuario-card">
            <Avatar nome={usuario.nome} />
            <div className="usuario-info">
              <b>{usuario.nome}</b>
              <small>{papel}</small>
            </div>
            <button className="icone" aria-label="Sair" title="Sair" onClick={sair}>
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      <div className="principal">
        <header className="topo">
          <div className="marca">
            <img src="/logo.svg" alt="" width="32" height="32" />
            <b>Reforça+</b>
          </div>
          <div className="topo-acoes">
            {instalar && (
              <button className="icone" aria-label="Instalar aplicativo" title="Instalar aplicativo" onClick={instalar}>
                <Download size={20} />
              </button>
            )}
            <Avatar nome={usuario.nome} pequeno />
            <button className="icone" aria-label="Sair" title="Sair" onClick={sair}>
              <LogOut size={20} />
            </button>
          </div>
        </header>
        {faixas}
        <main className="conteudo">
          <Tela key={`${atual.id}-${novoKey}`} usuario={usuario} navegar={navegar} abrirNovo={novoKey > 0} />
        </main>
        <footer className="rodape">
          <span>Reforça+, reforço escolar comunitário</span>
          <span>Projeto de extensão universitária, Prática Extensionista IV</span>
        </footer>
      </div>

      <nav className="nav-inferior" aria-label="Seções">
        {itensNav('nav-inferior-item')}
      </nav>
      <ConfirmHost />
      <ToastHost />
    </div>
  )
}
