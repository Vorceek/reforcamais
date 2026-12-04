import { useEffect, useState } from 'react'
import { api, sessao } from './api.js'
import Login from './pages/Login.jsx'
import Aulas from './pages/Aulas.jsx'
import Alunos from './pages/Alunos.jsx'
import Materiais from './pages/Materiais.jsx'

const ABAS = [
  { id: 'aulas', rotulo: 'Aulas', icone: '📅', Tela: Aulas },
  { id: 'alunos', rotulo: 'Alunos', icone: '🎒', Tela: Alunos },
  { id: 'materiais', rotulo: 'Materiais', icone: '📚', Tela: Materiais },
]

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

export default function App() {
  const [usuario, setUsuario] = useState(() => sessao.get()?.tutor ?? null)
  const [aba, setAba] = useState('aulas')
  const online = useOnline()
  const acordado = useServidorAcordado()

  useEffect(() => {
    const expirou = () => setUsuario(null)
    window.addEventListener('sessao-expirada', expirou)
    return () => window.removeEventListener('sessao-expirada', expirou)
  }, [])

  async function sair() {
    await sessao.limpar()
    setUsuario(null)
  }

  const avisos = (
    <>
      {!online && <div className="aviso offline">Você está offline: mostrando os dados salvos no aparelho.</div>}
      {online && !acordado && <div className="aviso">Servidor acordando, aguarde alguns segundos...</div>}
    </>
  )

  if (!usuario) {
    return (
      <>
        {avisos}
        <Login onEntrar={setUsuario} />
      </>
    )
  }

  const { Tela } = ABAS.find((a) => a.id === aba)

  return (
    <div className="app">
      <header className="topo">
        <div className="marca">
          <img src="/logo.svg" alt="" width="32" height="32" />
          <span>Reforça+</span>
        </div>
        <nav className="abas" aria-label="Seções">
          {ABAS.map((a) => (
            <button
              key={a.id}
              className={a.id === aba ? 'ativa' : ''}
              aria-current={a.id === aba ? 'page' : undefined}
              onClick={() => setAba(a.id)}
            >
              <span aria-hidden="true">{a.icone}</span> {a.rotulo}
            </button>
          ))}
        </nav>
        <div className="usuario">
          <span className="nome">Olá, {usuario.nome.split(' ')[0]}</span>
          <button className="secundario" onClick={sair}>
            Sair
          </button>
        </div>
      </header>
      {avisos}
      <main className="conteudo">
        <Tela usuario={usuario} />
      </main>
    </div>
  )
}
