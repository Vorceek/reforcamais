import { useState } from 'react'
import { api, sessao } from '../api.js'
import { mensagemErro } from '../hooks.js'

export default function Login({ onEntrar }) {
  const [cadastro, setCadastro] = useState(false)
  const [form, setForm] = useState({ nome: '', email: '', senha: '', codigo: '' })
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const campo = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) })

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
    <main className="login">
      <div className="cartao">
        <img src="/logo.svg" alt="" width="72" height="72" />
        <h1>Reforça+</h1>
        <p className="sub">Reforço escolar comunitário com tutores voluntários</p>
        <form onSubmit={enviar}>
          {cadastro && (
            <label>
              Nome
              <input required autoComplete="name" {...campo('nome')} />
            </label>
          )}
          <label>
            E-mail
            <input type="email" required autoComplete="email" {...campo('email')} />
          </label>
          <label>
            Senha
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
              Código de convite <small>(se a coordenação informou um)</small>
              <input {...campo('codigo')} />
            </label>
          )}
          {erro && <p className="erro" role="alert">{erro}</p>}
          <button disabled={enviando}>{enviando ? 'Aguarde...' : cadastro ? 'Criar conta de tutor' : 'Entrar'}</button>
        </form>
        <button className="link" onClick={() => { setCadastro(!cadastro); setErro('') }}>
          {cadastro ? 'Já tenho conta: entrar' : 'Sou voluntário: criar conta'}
        </button>
      </div>
    </main>
  )
}
