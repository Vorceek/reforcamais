import { useState } from 'react'
import { api, sessao } from '../api.js'
import { mensagemErro } from '../hooks.js'

export default function Login({ onEntrar, instalar }) {
  const [cadastro, setCadastro] = useState(false)
  const [form, setForm] = useState({ nome: '', email: '', senha: '', perfil: 'RESPONSAVEL', codigo: '' })
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const campo = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) })
  const trocar = (valor) => {
    setCadastro(valor)
    setErro('')
  }
  const tutor = form.perfil === 'TUTOR'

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
      <div className="login-caixa">
        <header className="login-cabecalho">
          <img src="/logo.svg" alt="" width="48" height="48" />
          <h1>Reforça+</h1>
          <p>Reforço escolar comunitário. Famílias pedem aulas; tutores voluntários atendem.</p>
        </header>

        <div className="abas-login">
          <button type="button" aria-pressed={!cadastro} className={cadastro ? '' : 'ativa'} onClick={() => trocar(false)}>
            Entrar
          </button>
          <button type="button" aria-pressed={cadastro} className={cadastro ? 'ativa' : ''} onClick={() => trocar(true)}>
            Criar conta
          </button>
        </div>

        <form onSubmit={enviar}>
          {cadastro && (
            <>
              <div className="escolha-perfil" role="radiogroup" aria-label="Tipo de conta">
                <label className={`opcao-perfil ${!tutor ? 'ativa' : ''}`}>
                  <input type="radio" name="perfil" value="RESPONSAVEL" checked={!tutor} onChange={() => setForm({ ...form, perfil: 'RESPONSAVEL' })} />
                  <b>Sou da família</b>
                  <small>Quero pedir aulas de reforço para um aluno</small>
                </label>
                <label className={`opcao-perfil ${tutor ? 'ativa' : ''}`}>
                  <input type="radio" name="perfil" value="TUTOR" checked={tutor} onChange={() => setForm({ ...form, perfil: 'TUTOR' })} />
                  <b>Sou tutor voluntário</b>
                  <small>Quero atender pedidos e dar aulas</small>
                </label>
              </div>
              <label>
                Nome completo
                <input required autoFocus autoComplete="name" {...campo('nome')} />
              </label>
            </>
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
          {cadastro && tutor && (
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

        <p className="login-nota">
          {cadastro && !tutor
            ? 'Os dados do aluno só ficam visíveis para o tutor que aceitar o pedido.'
            : 'O cadastro de tutores é feito com convite da coordenação, porque o portal guarda dados de alunos menores de idade.'}
        </p>
        {instalar && (
          <button type="button" className="link" onClick={instalar}>
            Instalar o aplicativo neste aparelho
          </button>
        )}
      </div>
      <p className="login-rodape">Projeto de extensão universitária</p>
    </main>
  )
}
