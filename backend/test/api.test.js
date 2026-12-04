// Testes de integração: exigem DATABASE_URL apontando para um Postgres com as migrations aplicadas.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';

after(() => prisma.$disconnect());

const unico = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

async function novoTutor() {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ nome: 'Tutor Teste', email: `t${unico()}@teste.dev`, senha: 'senha-segura-123' });
  assert.equal(res.status, 201);
  assert.equal(res.body.tutor.senhaHash, undefined);
  return { token: res.body.token, id: res.body.tutor.id, email: res.body.tutor.email };
}

test('health responde 200', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: 'ok' });
});

test('cadastro, login e senha errada', async () => {
  const t = await novoTutor();
  const ok = await request(app).post('/api/auth/login').send({ email: t.email, senha: 'senha-segura-123' });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);
  assert.equal(ok.body.tutor.senhaHash, undefined);
  const errado = await request(app).post('/api/auth/login').send({ email: t.email, senha: 'outra-senha' });
  assert.equal(errado.status, 401);
});

test('rotas de dados exigem token', async () => {
  assert.equal((await request(app).get('/api/alunos')).status, 401);
  assert.equal((await request(app).post('/api/alunos').send({ nome: 'X' })).status, 401);
  assert.equal((await request(app).get('/api/alunos').set('Authorization', 'Bearer abc')).status, 401);
});

test('CRUD de aluno e validação', async () => {
  const { token } = await novoTutor();
  const auth = { Authorization: `Bearer ${token}` };
  const criado = await request(app).post('/api/alunos').set(auth).send({ nome: 'Ana', serie: '5º ano', responsavel: '' });
  assert.equal(criado.status, 201);
  assert.equal(criado.body.responsavel, null);
  const editado = await request(app).put(`/api/alunos/${criado.body.id}`).set(auth).send({ nome: 'Ana Souza' });
  assert.equal(editado.body.nome, 'Ana Souza');
  assert.equal((await request(app).post('/api/alunos').set(auth).send({})).status, 400);
  assert.equal((await request(app).delete(`/api/alunos/${criado.body.id}`).set(auth)).status, 204);
  assert.equal((await request(app).get(`/api/alunos/${criado.body.id}`).set(auth)).status, 404);
});

test('material só aceita link http(s)', async () => {
  const { token } = await novoTutor();
  const auth = { Authorization: `Bearer ${token}` };
  const xss = await request(app).post('/api/materiais').set(auth)
    .send({ titulo: 'X', disciplina: 'Matemática', link: 'javascript:alert(1)' });
  assert.equal(xss.status, 400);
  const ok = await request(app).post('/api/materiais').set(auth)
    .send({ titulo: 'Frações', disciplina: 'Matemática', link: 'https://exemplo.org/fracoes.pdf' });
  assert.equal(ok.status, 201);
});

test('só o tutor responsável altera a aula', async () => {
  const dono = await novoTutor();
  const outro = await novoTutor();
  const aluno = await request(app).post('/api/alunos').set('Authorization', `Bearer ${dono.token}`).send({ nome: 'Bruno' });
  const aula = {
    alunoId: aluno.body.id,
    disciplina: 'Português',
    dataHora: '2026-12-10T14:00:00.000Z',
    modalidade: 'ONLINE',
    local: 'https://meet.exemplo.org/abc',
  };
  const criada = await request(app).post('/api/aulas').set('Authorization', `Bearer ${dono.token}`).send(aula);
  assert.equal(criada.status, 201);
  assert.equal(criada.body.tutor.id, dono.id);
  assert.equal(criada.body.aluno.nome, 'Bruno');

  const invasao = await request(app).put(`/api/aulas/${criada.body.id}`)
    .set('Authorization', `Bearer ${outro.token}`).send({ ...aula, disciplina: 'Hackeada' });
  assert.equal(invasao.status, 404);
  const apagar = await request(app).delete(`/api/aulas/${criada.body.id}`).set('Authorization', `Bearer ${outro.token}`);
  assert.equal(apagar.status, 404);

  const alunoInexistente = await request(app).post('/api/aulas')
    .set('Authorization', `Bearer ${dono.token}`).send({ ...aula, alunoId: 999999999 });
  assert.equal(alunoInexistente.status, 400);
});

test('tutor não altera conta de outro', async () => {
  const a = await novoTutor();
  const b = await novoTutor();
  const res = await request(app).put(`/api/tutores/${b.id}`).set('Authorization', `Bearer ${a.token}`).send({ nome: 'X' });
  assert.equal(res.status, 403);
});

test('cadastro exige código de convite quando REGISTER_CODE está definido', async () => {
  process.env.REGISTER_CODE = 'convite-de-teste';
  try {
    const corpo = { nome: 'Sem Convite', email: `c${unico()}@teste.dev`, senha: 'senha-segura-123' };
    assert.equal((await request(app).post('/api/auth/register').send(corpo)).status, 403);
    assert.equal((await request(app).post('/api/auth/register').send({ ...corpo, codigo: 'errado' })).status, 403);
    assert.equal((await request(app).post('/api/auth/register').send({ ...corpo, codigo: 'convite-de-teste' })).status, 201);
  } finally {
    delete process.env.REGISTER_CODE;
  }
});

test('lista de tutores não expõe e-mail', async () => {
  const { token } = await novoTutor();
  const res = await request(app).get('/api/tutores').set('Authorization', `Bearer ${token}`);
  assert.equal(res.status, 200);
  assert.ok(res.body.length > 0);
  assert.deepEqual(Object.keys(res.body[0]).sort(), ['id', 'nome']);
});
