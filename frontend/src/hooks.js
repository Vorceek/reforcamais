import { useCallback, useEffect, useState } from 'react'
import { api } from './api.js'

// Carrega uma lista da API e expõe recarregar() para depois de criar/editar/excluir.
export function useLista(caminho) {
  const [itens, setItens] = useState(null)
  const [erro, setErro] = useState('')

  const recarregar = useCallback(async () => {
    try {
      setItens(await api(caminho))
      setErro('')
    } catch (e) {
      setErro(e.message)
    }
  }, [caminho])

  useEffect(() => {
    recarregar()
  }, [recarregar])

  return { itens, erro, recarregar }
}

// Formata a mensagem de erro de validação da API para exibir no formulário.
export function mensagemErro(e) {
  if (!e.detalhes?.length) return e.message
  return e.detalhes.map((d) => `${d.campo}: ${d.mensagem}`).join(' · ')
}
