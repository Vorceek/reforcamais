import { useEffect, useId, useRef, useState } from 'react'
import { X, Check, AlertTriangle, Info } from 'lucide-react'
import { iniciais } from './formato.js'
import { registrar } from './avisos.js'

export function PageHeader({ titulo, descricao, children }) {
  return (
    <div className="cabecalho-pagina">
      <div>
        <h1>{titulo}</h1>
        {descricao && <p>{descricao}</p>}
      </div>
      {children && <div className="cabecalho-acoes">{children}</div>}
    </div>
  )
}

// Janela modal sobre o <dialog> nativo: foco preso, Esc fecha, fundo escurecido.
export function Modal({ aberto, titulo, descricao, onFechar, children, estreito }) {
  const ref = useRef(null)
  const tituloId = useId()
  const pressionouNoFundo = useRef(false)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (aberto && !d.open) d.showModal()
    else if (!aberto && d.open) d.close()
  }, [aberto])

  // Só fecha se o mouse desceu E subiu no fundo escurecido (arrastar uma seleção para fora não fecha).
  const mouseDesceu = (e) => {
    pressionouNoFundo.current = e.target === ref.current
  }
  const cliqueNoFundo = (e) => {
    if (e.target === ref.current && pressionouNoFundo.current) onFechar()
  }

  return (
    <dialog
      ref={ref}
      className={`modal ${estreito ? 'estreito' : ''}`}
      aria-labelledby={tituloId}
      onClose={onFechar}
      onMouseDown={mouseDesceu}
      onClick={cliqueNoFundo}
    >
      {aberto && (
        <div className="modal-caixa">
          <header className="modal-cabecalho">
            <div>
              <h2 id={tituloId}>{titulo}</h2>
              {descricao && <p>{descricao}</p>}
            </div>
            <button type="button" className="icone" aria-label="Fechar" onClick={onFechar}>
              <X size={20} />
            </button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  )
}

// ---------- Confirmação (ver confirmar() em avisos.js) ----------
export function ConfirmHost() {
  const [pedido, setPedido] = useState(null)

  useEffect(() => {
    registrar('confirmacao', setPedido)
    return () => {
      registrar('confirmacao', null)
      setPedido((p) => {
        p?.resolver(false) // host desmontado com pedido aberto: ninguém fica esperando
        return null
      })
    }
  }, [])

  const responder = (valor) => {
    pedido?.resolver(valor)
    setPedido(null)
  }

  return (
    <Modal aberto={!!pedido} titulo={pedido?.titulo} onFechar={() => pedido && responder(false)} estreito>
      <p className="modal-texto">{pedido?.texto}</p>
      <div className="modal-rodape">
        <button type="button" className="secundario" onClick={() => responder(false)}>
          Cancelar
        </button>
        <button type="button" autoFocus className={pedido?.perigo ? 'perigo' : ''} onClick={() => responder(true)}>
          {pedido?.confirmarTexto || 'Confirmar'}
        </button>
      </div>
    </Modal>
  )
}

// ---------- Avisos rápidos (ver avisar() em avisos.js) ----------
const ICONE_AVISO = { sucesso: Check, erro: AlertTriangle, info: Info }

export function ToastHost() {
  const [lista, setLista] = useState([])

  useEffect(() => {
    registrar('aviso', (aviso) => {
      setLista((l) => [...l, aviso])
      setTimeout(() => setLista((l) => l.filter((x) => x.id !== aviso.id)), 4000)
    })
    return () => registrar('aviso', null)
  }, [])

  return (
    <div className="avisos" aria-live="polite">
      {lista.map((a) => {
        const Icone = ICONE_AVISO[a.tipo] || Info
        return (
          <div key={a.id} className={`aviso-flutuante ${a.tipo}`}>
            <Icone size={18} />
            {a.texto}
          </div>
        )
      })}
    </div>
  )
}

// ---------- Peças pequenas ----------
export function Vazio({ icone: Icone, titulo, texto, children }) {
  return (
    <div className="vazio">
      {Icone && (
        <div className="vazio-icone">
          <Icone size={28} />
        </div>
      )}
      <h3>{titulo}</h3>
      {texto && <p>{texto}</p>}
      {children}
    </div>
  )
}

export function Avatar({ nome, pequeno }) {
  return (
    <span className={`avatar ${pequeno ? 'pequeno' : ''}`} aria-hidden="true">
      {iniciais(nome)}
    </span>
  )
}

export function Badge({ children, cor }) {
  return <span className={`badge ${cor || ''}`}>{children}</span>
}

export function Carregando({ linhas = 3 }) {
  return (
    <div className="esqueleto" role="status" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} />
      ))}
    </div>
  )
}
