// Ponte entre qualquer código e os componentes ConfirmHost/ToastHost (em ui.jsx),
// que se registram aqui ao montar.
const receptores = { confirmacao: null, aviso: null }

export function registrar(nome, fn) {
  receptores[nome] = fn
}

// confirmar({ titulo, texto, confirmarTexto, perigo }) devolve uma Promise<boolean>.
export function confirmar(opcoes) {
  return new Promise((resolver) => receptores.confirmacao?.({ ...opcoes, resolver }))
}

export function avisar(texto, tipo = 'sucesso') {
  receptores.aviso?.({ id: `${Date.now()}-${Math.random()}`, texto, tipo })
}
