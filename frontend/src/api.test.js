import { test, expect, vi, beforeEach } from 'vitest'

const armazenamento = new Map()
vi.stubGlobal('localStorage', {
  getItem: (k) => armazenamento.get(k) ?? null,
  setItem: (k, v) => armazenamento.set(k, v),
  removeItem: (k) => armazenamento.delete(k),
})
vi.stubGlobal('window', { dispatchEvent: vi.fn() })

const { api, sessao, ApiError } = await import('./api.js')

beforeEach(() => armazenamento.clear())

test('envia token Bearer e JSON para a API', async () => {
  sessao.set({ token: 'abc' })
  const fetch = vi.fn().mockResolvedValue({ ok: true, status: 201, json: async () => ({ id: 1 }) })
  vi.stubGlobal('fetch', fetch)

  const r = await api('/alunos', { method: 'POST', body: { nome: 'Ana' } })

  expect(r).toEqual({ id: 1 })
  const [url, opcoes] = fetch.mock.calls[0]
  expect(url).toMatch(/\/api\/alunos$/)
  expect(opcoes.headers.Authorization).toBe('Bearer abc')
  expect(opcoes.body).toBe('{"nome":"Ana"}')
})

test('401 com sessão encerra a sessão', async () => {
  sessao.set({ token: 'expirado' })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({ erro: 'Token inválido' }) }))

  await expect(api('/alunos')).rejects.toBeInstanceOf(ApiError)
  expect(sessao.get()).toBeNull()
})
