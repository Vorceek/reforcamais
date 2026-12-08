import { Router } from 'express';
import { z } from 'zod';
import { prisma } from './db.js';
import { soTutor, soResponsavel } from './auth.js';

const id = z.coerce.number().int().positive();
const texto = (max) => z.string().trim().min(1).max(max);
// Campo opcional de formulário: "" vira null.
const opcional = (max) => z.string().trim().max(max).nullish().transform((v) => v || null);

const alunoSchema = z.object({
  nome: texto(120),
  serie: opcional(40),
  responsavel: opcional(120),
  telefoneResponsavel: opcional(30),
});

const materialSchema = z.object({
  titulo: texto(160),
  disciplina: texto(60),
  // Só http(s): impede links "javascript:" (XSS) no front.
  link: z.url({ protocol: /^https?$/ }).max(500),
});

const aulaSchema = z.object({
  alunoId: id,
  disciplina: texto(60),
  dataHora: z.coerce.date(),
  modalidade: z.enum(['PRESENCIAL', 'ONLINE']),
  local: opcional(300),
});

const tutorSchema = z.object({ nome: texto(120) });

// O mural é visto por todos os tutores: texto livre não pode carregar telefone nem e-mail.
const semContato = (v) => !v || (!/\d[\d\s().-]{7,}\d/.test(v) && !/@/.test(v));
const msgContato = { message: 'Não informe telefone ou e-mail aqui; o tutor recebe o contato ao aceitar' };
const pedidoSchema = z.object({
  alunoId: id,
  disciplina: texto(60),
  descricao: opcional(500).refine(semContato, msgContato),
  modalidadeAceita: z.enum(['PRESENCIAL', 'ONLINE', 'QUALQUER']),
  disponibilidade: texto(300).refine(semContato, msgContato),
});

const aceiteSchema = z.object({
  dataHora: z.coerce.date().refine((d) => d > new Date(), { message: 'A data da aula precisa estar no futuro' }),
  modalidade: z.enum(['PRESENCIAL', 'ONLINE']),
  local: opcional(300),
});

const MAX_PEDIDOS_ABERTOS = 5;
const MAX_ACEITES_PENDENTES = 10; // aulas futuras vindas de pedidos, por tutor

// ---------- Escopos por perfil ----------
// Responsável: só os próprios alunos. Tutor: alunos compartilhados (cadastrados por tutores) ou com quem ele tem aula.
const escopoAluno = (u) =>
  u.perfil === 'RESPONSAVEL' ? { responsavelId: u.id } : { OR: [{ responsavelId: null }, { aulas: { some: { tutorId: u.id } } }] };
// Quem pode editar/excluir: o responsável os seus; o tutor só os compartilhados.
const donoAluno = (u) => (u.perfil === 'RESPONSAVEL' ? { responsavelId: u.id } : { responsavelId: null });
const escritaSoTutor = (req, res, next) => (req.method === 'GET' ? next() : soTutor(req, res, next));

export const router = Router();

// ---------- Alunos ----------
router.get('/alunos', async (req, res) =>
  res.json(await prisma.aluno.findMany({ where: escopoAluno(req.user), orderBy: { nome: 'asc' } })));
router.post('/alunos', async (req, res) =>
  res.status(201).json(
    await prisma.aluno.create({
      data: { ...alunoSchema.parse(req.body), responsavelId: req.user.perfil === 'RESPONSAVEL' ? req.user.id : null },
    }),
  ));
router.get('/alunos/:id', async (req, res) =>
  res.json(await prisma.aluno.findFirstOrThrow({ where: { id: id.parse(req.params.id), ...escopoAluno(req.user) } })));
router.put('/alunos/:id', async (req, res) =>
  res.json(
    await prisma.aluno.update({ where: { id: id.parse(req.params.id), ...donoAluno(req.user) }, data: alunoSchema.parse(req.body) }),
  ));
router.delete('/alunos/:id', async (req, res) => {
  await prisma.aluno.delete({ where: { id: id.parse(req.params.id), ...donoAluno(req.user) } });
  res.status(204).end();
});

// ---------- Materiais: todos leem, só tutores escrevem ----------
const materiais = Router();
materiais.use(escritaSoTutor);
materiais.get('/', async (req, res) =>
  res.json(
    await prisma.material.findMany({
      where: typeof req.query.disciplina === 'string' && req.query.disciplina ? { disciplina: req.query.disciplina } : {},
      orderBy: { createdAt: 'desc' },
    }),
  ));
materiais.post('/', async (req, res) => res.status(201).json(await prisma.material.create({ data: materialSchema.parse(req.body) })));
materiais.get('/:id', async (req, res) => res.json(await prisma.material.findUniqueOrThrow({ where: { id: id.parse(req.params.id) } })));
materiais.put('/:id', async (req, res) =>
  res.json(await prisma.material.update({ where: { id: id.parse(req.params.id) }, data: materialSchema.parse(req.body) })));
materiais.delete('/:id', async (req, res) => {
  await prisma.material.delete({ where: { id: id.parse(req.params.id) } });
  res.status(204).end();
});
router.use('/materiais', materiais);

// ---------- Tutores: lista só id e nome (sem e-mail) para tutores; cada um só altera/exclui a própria conta ----------
router.get('/tutores', soTutor, async (req, res) =>
  res.json(await prisma.tutor.findMany({ where: { perfil: 'TUTOR' }, select: { id: true, nome: true }, orderBy: { nome: 'asc' } })));
router.put('/tutores/:id', async (req, res) => {
  const contaId = id.parse(req.params.id);
  if (contaId !== req.user.id) return res.status(403).json({ erro: 'Só é possível alterar a própria conta' });
  res.json(await prisma.tutor.update({ where: { id: contaId }, data: tutorSchema.parse(req.body) }));
});
router.delete('/tutores/:id', async (req, res) => {
  const contaId = id.parse(req.params.id);
  if (contaId !== req.user.id) return res.status(403).json({ erro: 'Só é possível excluir a própria conta' });
  // Pedidos com aula futura aceitos por este tutor voltam ao mural; as aulas dele são apagadas em cascata.
  await prisma.$transaction([
    prisma.pedidoAula.updateMany({
      where: { tutorId: contaId, status: 'ACEITO', aula: { dataHora: { gt: new Date() } } },
      data: { status: 'ABERTO', tutorId: null, aulaId: null },
    }),
    prisma.tutor.delete({ where: { id: contaId } }),
  ]);
  res.status(204).end();
});

// ---------- Aulas: tutores veem a agenda inteira; responsáveis só as dos seus alunos; só o tutor da aula altera ----------
const comNomes = {
  aluno: { select: { id: true, nome: true } },
  tutor: { select: { id: true, nome: true } },
  pedido: { select: { id: true } },
};
// Aulas avulsas só para alunos compartilhados; aulas de alunos de família nascem do pedido aceito.
const alunoCompartilhado = async (alunoId) => !!(await prisma.aluno.findFirst({ where: { id: alunoId, responsavelId: null }, select: { id: true } }));

router.get('/aulas', async (req, res) =>
  res.json(
    await prisma.aula.findMany({
      // Tutor: aulas de alunos compartilhados ou de alunos que ele atende; aulas de alunos de outras famílias ficam fora.
      where: { aluno: req.user.perfil === 'RESPONSAVEL' ? { responsavelId: req.user.id } : escopoAluno(req.user) },
      include: comNomes,
      orderBy: { dataHora: 'asc' },
    }),
  ));
router.post('/aulas', soTutor, async (req, res) => {
  const dados = aulaSchema.parse(req.body);
  if (!(await alunoCompartilhado(dados.alunoId))) return res.status(400).json({ erro: 'Referência inválida' });
  res.status(201).json(await prisma.aula.create({ data: { ...dados, tutorId: req.user.id }, include: comNomes }));
});
router.put('/aulas/:id', soTutor, async (req, res) => {
  const aulaId = id.parse(req.params.id);
  const dados = aulaSchema.parse(req.body);
  const atual = await prisma.aula.findFirstOrThrow({ where: { id: aulaId, tutorId: req.user.id }, include: { pedido: { select: { id: true } } } });
  // Aula criada a partir de um pedido mantém o aluno e a disciplina do pedido.
  if (atual.pedido) Object.assign(dados, { alunoId: atual.alunoId, disciplina: atual.disciplina });
  else if (!(await alunoCompartilhado(dados.alunoId))) return res.status(400).json({ erro: 'Referência inválida' });
  res.json(await prisma.aula.update({ where: { id: aulaId, tutorId: req.user.id }, data: dados, include: comNomes }));
});
router.delete('/aulas/:id', soTutor, async (req, res) => {
  const aulaId = id.parse(req.params.id);
  // Se a aula (ainda futura) veio de um pedido, ele volta ao mural; aula já realizada não reabre o pedido.
  // Se a aula não for deste tutor, o delete falha e a reabertura é desfeita.
  await prisma.$transaction([
    prisma.pedidoAula.updateMany({
      where: { aulaId, tutorId: req.user.id, aula: { dataHora: { gt: new Date() } } },
      data: { status: 'ABERTO', tutorId: null, aulaId: null },
    }),
    prisma.aula.delete({ where: { id: aulaId, tutorId: req.user.id } }),
  ]);
  res.status(204).end();
});

// ---------- Pedidos de aula ----------
const aulaDoPedido = { select: { id: true, dataHora: true, modalidade: true, local: true, aluno: { select: { nome: true } } } };
// O tutor só conhece o aluno (nome, contato) depois de aceitar; no mural aparece apenas a série.
const selectTutor = {
  id: true, disciplina: true, descricao: true, modalidadeAceita: true, disponibilidade: true, status: true, tutorId: true, aulaId: true, createdAt: true,
  aluno: { select: { serie: true } },
  aula: aulaDoPedido,
};
const selectResponsavel = {
  ...selectTutor,
  aluno: { select: { id: true, nome: true, serie: true } },
  tutor: { select: { id: true, nome: true } },
};

router.get('/pedidos', async (req, res) => {
  const responsavel = req.user.perfil === 'RESPONSAVEL';
  res.json(
    await prisma.pedidoAula.findMany({
      where: responsavel ? { aluno: { responsavelId: req.user.id } } : { OR: [{ status: 'ABERTO' }, { tutorId: req.user.id, status: 'ACEITO' }] },
      select: responsavel ? selectResponsavel : selectTutor,
      orderBy: { createdAt: 'desc' },
    }),
  );
});

router.post('/pedidos', soResponsavel, async (req, res) => {
  const dados = pedidoSchema.parse(req.body);
  const aluno = await prisma.aluno.findFirst({ where: { id: dados.alunoId, responsavelId: req.user.id } });
  if (!aluno) return res.status(404).json({ erro: 'Registro não encontrado' });
  if (!aluno.telefoneResponsavel) return res.status(400).json({ erro: 'Informe o telefone do responsável no cadastro do aluno' });
  const abertos = await prisma.pedidoAula.count({ where: { status: 'ABERTO', aluno: { responsavelId: req.user.id } } });
  if (abertos >= MAX_PEDIDOS_ABERTOS) return res.status(409).json({ erro: `Limite de ${MAX_PEDIDOS_ABERTOS} pedidos em aberto` });
  res.status(201).json(await prisma.pedidoAula.create({ data: dados, select: selectResponsavel }));
});

router.post('/pedidos/:id/aceitar', soTutor, async (req, res) => {
  const pedidoId = id.parse(req.params.id);
  const dados = aceiteSchema.parse(req.body);
  const pendentes = await prisma.pedidoAula.count({ where: { tutorId: req.user.id, status: 'ACEITO', aula: { dataHora: { gt: new Date() } } } });
  if (pendentes >= MAX_ACEITES_PENDENTES) return res.status(409).json({ erro: `Você já tem ${MAX_ACEITES_PENDENTES} aulas futuras de pedidos. Realize-as antes de aceitar outros` });
  const resultado = await prisma.$transaction(async (tx) => {
    // updateMany condicional: se dois tutores aceitarem ao mesmo tempo, só o primeiro encontra o pedido ABERTO.
    const { count } = await tx.pedidoAula.updateMany({
      where: { id: pedidoId, status: 'ABERTO', modalidadeAceita: { in: ['QUALQUER', dados.modalidade] } },
      data: { status: 'ACEITO', tutorId: req.user.id },
    });
    if (!count) return null;
    const p = await tx.pedidoAula.findUniqueOrThrow({ where: { id: pedidoId } });
    const aula = await tx.aula.create({ data: { ...dados, alunoId: p.alunoId, disciplina: p.disciplina, tutorId: req.user.id } });
    return tx.pedidoAula.update({ where: { id: pedidoId }, data: { aulaId: aula.id }, select: selectTutor });
  });
  if (!resultado) return res.status(409).json({ erro: 'Este pedido não está mais disponível para a modalidade escolhida' });
  res.json(resultado);
});

router.post('/pedidos/:id/cancelar', soResponsavel, async (req, res) => {
  const pedidoId = id.parse(req.params.id);
  // Pode cancelar um pedido aberto ou um aceito cuja aula ainda não aconteceu (a aula é removida junto).
  const p = await prisma.pedidoAula.findFirstOrThrow({
    where: {
      id: pedidoId,
      aluno: { responsavelId: req.user.id },
      OR: [{ status: 'ABERTO' }, { status: 'ACEITO', aula: { dataHora: { gt: new Date() } } }],
    },
  });
  // O status no where é uma trava otimista contra um aceite que chegue ao mesmo tempo.
  await prisma.$transaction([
    prisma.pedidoAula.update({ where: { id: pedidoId, status: p.status }, data: { status: 'CANCELADO', aulaId: null } }),
    ...(p.aulaId ? [prisma.aula.delete({ where: { id: p.aulaId, alunoId: p.alunoId } })] : []),
  ]);
  res.json(await prisma.pedidoAula.findUniqueOrThrow({ where: { id: pedidoId }, select: selectResponsavel }));
});
