import { useState } from 'react'
import { CalendarCheck, BookOpen, WifiOff, Download, ShieldCheck } from 'lucide-react'
import { api, sessao } from '../api.js'
import { mensagemErro } from '../hooks.js'

const DESTAQUES = [
  { Icone: CalendarCheck, titulo: 'Agenda compartilhada', texto: 'Aulas presenciais e on-line organizadas entre os tutores.' },
  { Icone: BookOpen, titulo: 'Materiais de estudo', texto: 'Biblioteca de conteúdos por disciplina, sempre à mão.' },
  { Icone: WifiOff, titulo: 'Funciona sem internet', texto: 'Instale no celular e consulte a agenda mesmo sem conexão.' },
]

export default function Login({ onEntrar, instalar }) {
  const [cadastro, setCadastro] = useState(false)
  const [form, setForm] = useState({ nome: '', email: '', senha: '', codigo: '' })
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const campo = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) })
  const trocar = (valor) => {
    setCadastro(valor)
    setErro('')
  }

  async function enviar(e) {
    e.preventDefault()
    setEnviando(true)
    setErro('')
    try {
      const body = cadastro ? form : { email: form.email, senha: form.senha }
      const r = await api(cadastro ? '/auth/register' : '/auth/login', { method: 'POST', body })
      sessao.set(r)
      onEntrar(r.tutor)
    } catch (e) {
      setErro(mensagemErro(e))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="login">
      <aside className="login-painel">
        <div className="marca">
          <img src="/logo.svg" alt="" width="44" height="44" />
          <div>
            <b>Reforça+</b>
            <small>Reforço escolar comunitário</small>
          </div>
        </div>
        <h1>Conectando tutores voluntários a quem mais precisa de reforço escolar</h1>
        <p>Portal para organizar aulas, alunos e materiais de estudo em espaços comunitários da rede pública.</p>
        <ul className="destaques">
          {DESTAQUES.map(({ Icone, titulo, texto }) => (
            <li key={titulo}>
              <span className="destaque-icone">
                <Icone size={18} />
              </span>
              <div>
                <b>{titulo}</b>
                <small>{texto}</small>
              </div>
            </li>
          ))}
        </ul>
        <p className="login-rodape">Projeto de extensão universitária</p>
      </aside>

      <main className="login-formulario">
        <div className="login-caixa">
          <div className="abas-login">
            <button type="button" aria-pressed={!cadastro} className={cadastro ? '' : 'ativa'} onClick={() => trocar(false)}>
              Entrar
            </button>
            <button type="button" aria-pressed={cadastro} className={cadastro ? 'ativa' : ''} onClick={() => trocar(true)}>
              Criar conta
            </button>
          </div>
          <h2>{cadastro ? 'Cadastro de tutor voluntário' : 'Acesso ao portal'}</h2>
          <p className="login-sub">
            {cadastro ? 'Use o código de convite recebido da coordenação.' : 'Entre com o e-mail e a senha cadastrados.'}
          </p>
          <form onSubmit={enviar}>
            {cadastro && (
              <label>
                Nome completo
                <input required autoFocus autoComplete="name" {...campo('nome')} />
              </label>
            )}
            <label>
              E-mail
              <input type="email" required autoFocus={!cadastro} autoComplete="email" {...campo('email')} />
            </label>
            <label>
              Senha {cadastro && <small>(mínimo de 8 caracteres)</small>}
              <input
                type="password"
                required
                minLength={cadastro ? 8 : undefined}
                autoComplete={cadastro ? 'new-password' : 'current-password'}
                {...campo('senha')}
              />
            </label>
            {cadastro && (
              <label>
                Código de convite <small>(fornecido pela coordenação)</small>
                <input autoComplete="off" {...campo('codigo')} />
              </label>
            )}
            {erro && (
              <p className="erro-inline" role="alert">
                {erro}
              </p>
            )}
            <button type="submit" disabled={enviando}>
              {enviando ? 'Aguarde...' : cadastro ? 'Criar conta' : 'Entrar'}
            </button>
          </form>
          {instalar && (
            <button type="button" className="link" onClick={instalar}>
              <Download size={16} /> Instalar aplicativo neste aparelho
            </button>
          )}
          <p className="login-privacidade">
            <ShieldCheck size={15} /> Os dados dos alunos ficam visíveis apenas para tutores autorizados.
          </p>
        </div>
      </main>
    </div>
  )
}
