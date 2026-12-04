const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')

export const sessao = {
  get: () => JSON.parse(localStorage.getItem('sessao') || 'null'),
  set: (s) => localStorage.setItem('sessao', JSON.stringify(s)),
  async limpar() {
    localStorage.removeItem('sessao')
    // Não deixa dados de alunos no cache de um aparelho compartilhado.
    if (typeof caches !== 'undefined') await caches.delete('api')
  },
}

export class ApiError extends Error {
  constructor(status, corpo) {
    super(corpo?.erro || `Erro ${status}`)
    this.status = status
    this.detalhes = corpo?.detalhes
  }
}

export async function api(caminho, { method = 'GET', body } = {}) {
  const headers = {}
  const token = sessao.get()?.token
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const res = await fetch(`${BASE}/api${caminho}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (res.status === 204) return null
  const corpo = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && token) {
      await sessao.limpar()
      window.dispatchEvent(new Event('sessao-expirada'))
    }
    throw new ApiError(res.status, corpo)
  }
  return corpo
}
