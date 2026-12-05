// Formatação de datas e textos em pt-BR, usada por várias telas.
const f = (opcoes) => new Intl.DateTimeFormat('pt-BR', opcoes)
const diaLongo = f({ weekday: 'long', day: 'numeric', month: 'long' })
const diaCurto = f({ weekday: 'short', day: '2-digit', month: '2-digit' })
const dataCompleta = f({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const dataNumerica = f({ day: '2-digit', month: '2-digit', year: 'numeric' })
const mesCurto = f({ month: 'short' })
const horaMinuto = f({ hour: '2-digit', minute: '2-digit' })

export const capitalizar = (s) => s.charAt(0).toUpperCase() + s.slice(1)

export const fmt = {
  dia: (d) => capitalizar(diaLongo.format(new Date(d))),
  diaCurto: (d) => capitalizar(diaCurto.format(new Date(d))),
  dataCompleta: (d) => capitalizar(dataCompleta.format(new Date(d))),
  data: (d) => dataNumerica.format(new Date(d)),
  mes: (d) => mesCurto.format(new Date(d)).replace('.', ''),
  hora: (d) => horaMinuto.format(new Date(d)),
  dataHora: (d) => `${fmt.diaCurto(d)}, ${fmt.hora(d)}`,
}

// Identifica o dia (sem a hora) para agrupar a agenda.
export const chaveDia = (d) => {
  const x = new Date(d)
  return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`
}

export const saudacao = (d = new Date()) => {
  const h = d.getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export const iniciais = (nome) =>
  nome
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()

// Busca sem diferenciar acentos nem maiúsculas.
export const normalizar = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

// <input type="datetime-local"> trabalha com horário local sem fuso; a API guarda em UTC.
export const paraInputLocal = (iso) => {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export const ehLink = (texto) => /^https?:\/\//i.test(texto || '')

export const dominio = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
