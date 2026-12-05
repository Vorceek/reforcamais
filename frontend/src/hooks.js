import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api.js'

// Carrega uma lista da API e expõe recarregar() para depois de criar/editar/excluir.
export function useLista(caminho) {
  const [itens, setItens] = useState(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)
  const pedido = useRef(0)

  const recarregar = useCallback(async () => {
    const n = ++pedido.current
    try {
      const dados = await api(caminho)
      if (n !== pedido.current) return // já existe uma resposta mais recente
      setItens(dados)
      setErro('')
    } catch (e) {
      if (n === pedido.current) setErro(e.message)
    } finally {
      if (n === pedido.current) setCarregando(false)
    }
  }, [caminho])

  useEffect(() => {
    recarregar()
  }, [recarregar])

  return { itens, erro, carregando, recarregar }
}

// Relógio que avança a cada minuto: as listas de "próximas aulas" acompanham o tempo
// mesmo com o aplicativo aberto por horas.
export function useAgora(intervaloMs = 60000) {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), intervaloMs)
    return () => clearInterval(t)
  }, [intervaloMs])
  return agora
}

// Formata a mensagem de erro de validação da API para exibir no formulário.
export function mensagemErro(e) {
  if (!e.detalhes?.length) return e.message
  return e.detalhes.map((d) => `${d.campo}: ${d.mensagem}`).join('; ')
}
