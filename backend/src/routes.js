import { Router } from 'express';
import { z } from 'zod';
import { prisma } from './db.js';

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

// CRUD de recurso compartilhado entre os tutores (alunos e materiais).
function crud(model, schema, { orderBy, filtros = () => ({}) }) {
  const r = Router();
  r.get('/', async (req, res) => res.json(await model.findMany({ where: filtros(req.query), orderBy })));
  r.post('/', async (req, res) => res.status(201).json(await model.create({ data: schema.parse(req.body) })));
  r.get('/:id', async (req, res) =>
    res.json(await model.findUniqueOrThrow({ where: { id: id.parse(req.params.id) } })));
  r.put('/:id', async (req, res) =>
    res.json(await model.update({ where: { id: id.parse(req.params.id) }, data: schema.parse(req.body) })));
  r.delete('/:id', async (req, res) => {
    await model.delete({ where: { id: id.parse(req.params.id) } });
    res.status(204).end();
  });
  return r;
}

export const router = Router();

router.use('/alunos', crud(prisma.aluno, alunoSchema, { orderBy: { nome: 'asc' } }));
router.use(
  '/materiais',
  crud(prisma.material, materialSchema, {
    orderBy: { createdAt: 'desc' },
    filtros: (q) => (typeof q.disciplina === 'string' && q.disciplina ? { disciplina: q.disciplina } : {}),
  }),
);

// Tutores: lista só id e nome (sem e-mail); cada um só altera/exclui a própria conta.
router.get('/tutores', async (req, res) =>
  res.json(await prisma.tutor.findMany({ select: { id: true, nome: true }, orderBy: { nome: 'asc' } })));
router.put('/tutores/:id', async (req, res) => {
  const tutorId = id.parse(req.params.id);
  if (tutorId !== req.user.id) return res.status(403).json({ erro: 'Só é possível alterar a própria conta' });
  res.json(await prisma.tutor.update({ where: { id: tutorId }, data: tutorSchema.parse(req.body) }));
});
router.delete('/tutores/:id', async (req, res) => {
  const tutorId = id.parse(req.params.id);
  if (tutorId !== req.user.id) return res.status(403).json({ erro: 'Só é possível excluir a própria conta' });
  await prisma.tutor.delete({ where: { id: tutorId } });
  res.status(204).end();
});

// Aulas: qualquer tutor vê a agenda; só o tutor responsável altera/exclui.
const comNomes = {
  aluno: { select: { id: true, nome: true } },
  tutor: { select: { id: true, nome: true } },
};
router.get('/aulas', async (req, res) =>
  res.json(await prisma.aula.findMany({ include: comNomes, orderBy: { dataHora: 'asc' } })));
router.post('/aulas', async (req, res) =>
  res.status(201).json(
    await prisma.aula.create({ data: { ...aulaSchema.parse(req.body), tutorId: req.user.id }, include: comNomes }),
  ));
router.put('/aulas/:id', async (req, res) =>
  res.json(
    await prisma.aula.update({
      where: { id: id.parse(req.params.id), tutorId: req.user.id },
      data: aulaSchema.parse(req.body),
      include: comNomes,
    }),
  ));
router.delete('/aulas/:id', async (req, res) => {
  await prisma.aula.delete({ where: { id: id.parse(req.params.id), tutorId: req.user.id } });
  res.status(204).end();
});
