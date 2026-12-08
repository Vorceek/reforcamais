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

// ---------- Perfis e pedidos de aula ----------
async function novaConta(perfil, extra = {}) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ nome: `Conta ${perfil}`, email: `${perfil.toLowerCase()}${unico()}@teste.dev`, senha: 'senha-segura-123', perfil, ...extra });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.tutor.perfil, perfil);
  return { token: res.body.token, auth: { Authorization: `Bearer ${res.body.token}` }, id: res.body.tutor.id };
}
const amanha = () => new Date(Date.now() + 86400000).toISOString();

test('família se cadastra sem convite; tutor sem convite recebe 403', async () => {
  process.env.REGISTER_CODE = 'convite-de-teste';
  try {
    await novaConta('RESPONSAVEL');
    const semCodigo = await request(app).post('/api/auth/register')
      .send({ nome: 'Tutor', email: `x${unico()}@teste.dev`, senha: 'senha-segura-123', perfil: 'TUTOR' });
    assert.equal(semCodigo.status, 403);
  } finally {
    delete process.env.REGISTER_CODE;
  }
});

test('token antigo sem perfil age como tutor', async () => {
  const { default: jwt } = await import('jsonwebtoken');
  const t = await novoTutor();
  const antigo = jwt.sign({ sub: t.id, nome: 'Antigo' }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' });
  const res = await request(app).get('/api/tutores').set('Authorization', `Bearer ${antigo}`);
  assert.equal(res.status, 200);
});

test('responsável só vê os próprios alunos e não acessa recursos de tutor', async () => {
  const familiaA = await novaConta('RESPONSAVEL');
  const familiaB = await novaConta('RESPONSAVEL');
  const tutor = await novoTutor();
  const alunoA = (await request(app).post('/api/alunos').set(familiaA.auth).send({ nome: 'Filho A', telefoneResponsavel: '47 9999' })).body;
  assert.equal(alunoA.responsavelId, familiaA.id);

  const listaB = await request(app).get('/api/alunos').set(familiaB.auth);
  assert.deepEqual(listaB.body, []);
  assert.equal((await request(app).get(`/api/alunos/${alunoA.id}`).set(familiaB.auth)).status, 404);
  assert.equal((await request(app).put(`/api/alunos/${alunoA.id}`).set(familiaB.auth).send({ nome: 'X' })).status, 404);

  // Tutor não vê aluno de família sem aula com ele, nem edita, nem agenda aula para ele
  const listaTutor = await request(app).get('/api/alunos').set(tutor.auth ?? { Authorization: `Bearer ${tutor.token}` });
  assert.ok(!listaTutor.body.some((a) => a.id === alunoA.id));
  assert.equal((await request(app).put(`/api/alunos/${alunoA.id}`).set('Authorization', `Bearer ${tutor.token}`).send({ nome: 'X' })).status, 404);
  const aulaIndevida = await request(app).post('/api/aulas').set('Authorization', `Bearer ${tutor.token}`)
    .send({ alunoId: alunoA.id, disciplina: 'Matemática', dataHora: amanha(), modalidade: 'ONLINE' });
  assert.equal(aulaIndevida.status, 400);

  // Recursos de tutor
  assert.equal((await request(app).get('/api/tutores').set(familiaA.auth)).status, 403);
  assert.equal((await request(app).post('/api/aulas').set(familiaA.auth).send({})).status, 403);
  assert.equal((await request(app).post('/api/materiais').set(familiaA.auth).send({})).status, 403);
  assert.equal((await request(app).get('/api/materiais').set(familiaA.auth)).status, 200);
  assert.equal((await request(app).post(`/api/pedidos`).set('Authorization', `Bearer ${tutor.token}`).send({})).status, 403);
});

test('fluxo completo: pedido, mural, aceite, desistência e cancelamento', async () => {
  const familia = await novaConta('RESPONSAVEL');
  const tutor1 = await novaConta('TUTOR');
  const tutor2 = await novaConta('TUTOR');
  const semTelefone = (await request(app).post('/api/alunos').set(familia.auth).send({ nome: 'Sem Fone' })).body;
  const aluno = (await request(app).post('/api/alunos').set(familia.auth).send({ nome: 'Clara', serie: '7º ano', telefoneResponsavel: '(47) 98888-0000' })).body;
  const pedidoBase = { disciplina: 'Matemática', descricao: 'Frações', modalidadeAceita: 'ONLINE', disponibilidade: 'Tardes' };

  // Validações de criação
  assert.equal((await request(app).post('/api/pedidos').set(familia.auth).send({ ...pedidoBase, alunoId: semTelefone.id })).status, 400);
  const comTelefone = await request(app).post('/api/pedidos').set(familia.auth).send({ ...pedidoBase, alunoId: aluno.id, descricao: 'me liga 47 98888-0000' });
  assert.equal(comTelefone.status, 400);
  const criado = await request(app).post('/api/pedidos').set(familia.auth).send({ ...pedidoBase, alunoId: aluno.id });
  assert.equal(criado.status, 201);
  assert.equal(criado.body.status, 'ABERTO');
  const pedidoId = criado.body.id;

  // Mural do tutor: sem nome nem telefone do aluno
  const mural = await request(app).get('/api/pedidos').set(tutor1.auth);
  const noMural = mural.body.find((p) => p.id === pedidoId);
  assert.ok(noMural);
  assert.deepEqual(noMural.aluno, { serie: '7º ano' });
  assert.equal(noMural.tutor, undefined);

  // Modalidade incompatível e aceite
  const presencial = { dataHora: amanha(), modalidade: 'PRESENCIAL', local: 'Centro' };
  assert.equal((await request(app).post(`/api/pedidos/${pedidoId}/aceitar`).set(tutor1.auth).send(presencial)).status, 409);
  const aceite = await request(app).post(`/api/pedidos/${pedidoId}/aceitar`).set(tutor1.auth)
    .send({ dataHora: amanha(), modalidade: 'ONLINE', local: 'https://meet.exemplo.org/x' });
  assert.equal(aceite.status, 200, JSON.stringify(aceite.body));
  assert.equal(aceite.body.status, 'ACEITO');
  assert.equal(aceite.body.tutorId, tutor1.id);
  assert.equal(aceite.body.aula.aluno.nome, 'Clara');
  assert.equal((await request(app).post(`/api/pedidos/${pedidoId}/aceitar`).set(tutor2.auth).send(presencial)).status, 409);

  // Família vê o aceite; tutor passa a ver o aluno com telefone
  const meus = await request(app).get('/api/pedidos').set(familia.auth);
  const meu = meus.body.find((p) => p.id === pedidoId);
  assert.equal(meu.status, 'ACEITO');
  assert.equal(meu.tutor.id, tutor1.id);
  assert.ok(meu.aula.dataHora);
  const alunosTutor = await request(app).get('/api/alunos').set(tutor1.auth);
  assert.equal(alunosTutor.body.find((a) => a.id === aluno.id)?.telefoneResponsavel, '(47) 98888-0000');
  // Mesmo atendendo o aluno, o tutor não cria aula avulsa para aluno de família (só via pedido)
  const avulsa = await request(app).post('/api/aulas').set(tutor1.auth)
    .send({ alunoId: aluno.id, disciplina: 'Extra', dataHora: amanha(), modalidade: 'ONLINE' });
  assert.equal(avulsa.status, 400);
  assert.ok(!(await request(app).get('/api/alunos').set(tutor2.auth)).body.some((a) => a.id === aluno.id));
  const agendaFamilia = await request(app).get('/api/aulas').set(familia.auth);
  assert.equal(agendaFamilia.body.length, 1);
  assert.equal(agendaFamilia.body[0].pedido.id, pedidoId);
  // Outro tutor não vê a aula de um aluno de família que ele não atende
  assert.ok(!(await request(app).get('/api/aulas').set(tutor2.auth)).body.some((a) => a.id === aceite.body.aulaId));
  // Editar a aula não troca o aluno nem a disciplina do pedido
  const editada = await request(app).put(`/api/aulas/${aceite.body.aulaId}`).set(tutor1.auth)
    .send({ alunoId: 999999, disciplina: 'Outra', dataHora: amanha(), modalidade: 'ONLINE' });
  assert.equal(editada.status, 200);
  assert.equal(editada.body.disciplina, 'Matemática');
  assert.equal(editada.body.aluno.nome, 'Clara');

  // Desistência: excluir a aula reabre o pedido
  assert.equal((await request(app).delete(`/api/aulas/${aceite.body.aulaId}`).set(tutor2.auth)).status, 404);
  assert.equal((await request(app).delete(`/api/aulas/${aceite.body.aulaId}`).set(tutor1.auth)).status, 204);
  const reaberto = (await request(app).get('/api/pedidos').set(familia.auth)).body.find((p) => p.id === pedidoId);
  assert.equal(reaberto.status, 'ABERTO');
  assert.equal(reaberto.tutorId, null);

  // Cancelamento pela família; cancelar de novo dá 404; outra família não consegue
  const outra = await novaConta('RESPONSAVEL');
  assert.equal((await request(app).post(`/api/pedidos/${pedidoId}/cancelar`).set(outra.auth)).status, 404);
  const cancelado = await request(app).post(`/api/pedidos/${pedidoId}/cancelar`).set(familia.auth);
  assert.equal(cancelado.status, 200);
  assert.equal(cancelado.body.status, 'CANCELADO');
  assert.equal((await request(app).post(`/api/pedidos/${pedidoId}/cancelar`).set(familia.auth)).status, 404);
  assert.ok(!(await request(app).get('/api/pedidos').set(tutor1.auth)).body.some((p) => p.id === pedidoId));
});

test('cancelar pedido aceito remove a aula; limite de pedidos abertos', async () => {
  const familia = await novaConta('RESPONSAVEL');
  const tutor = await novaConta('TUTOR');
  const aluno = (await request(app).post('/api/alunos').set(familia.auth).send({ nome: 'Davi', telefoneResponsavel: '47 9' })).body;
  const base = { alunoId: aluno.id, disciplina: 'Ciências', modalidadeAceita: 'QUALQUER', disponibilidade: 'Manhãs' };
  const p = (await request(app).post('/api/pedidos').set(familia.auth).send(base)).body;
  const aceite = await request(app).post(`/api/pedidos/${p.id}/aceitar`).set(tutor.auth).send({ dataHora: amanha(), modalidade: 'PRESENCIAL' });
  assert.equal(aceite.status, 200);
  assert.equal((await request(app).post(`/api/pedidos/${p.id}/cancelar`).set(familia.auth)).status, 200);
  assert.equal((await request(app).get(`/api/aulas`).set(tutor.auth)).body.some((a) => a.id === aceite.body.aulaId), false);

  for (let i = 0; i < 5; i++) assert.equal((await request(app).post('/api/pedidos').set(familia.auth).send(base)).status, 201);
  assert.equal((await request(app).post('/api/pedidos').set(familia.auth).send(base)).status, 409);
});

test('excluir aula já realizada não reabre o pedido', async () => {
  const familia = await novaConta('RESPONSAVEL');
  const tutor = await novaConta('TUTOR');
  const aluno = (await request(app).post('/api/alunos').set(familia.auth).send({ nome: 'Eva', telefoneResponsavel: '47 9' })).body;
  const p = (await request(app).post('/api/pedidos').set(familia.auth)
    .send({ alunoId: aluno.id, disciplina: 'História', modalidadeAceita: 'QUALQUER', disponibilidade: 'Sábados' })).body;
  const aceite = await request(app).post(`/api/pedidos/${p.id}/aceitar`).set(tutor.auth).send({ dataHora: amanha(), modalidade: 'ONLINE' });
  assert.equal(aceite.status, 200);
  // Simula a aula já ter acontecido
  await prisma.aula.update({ where: { id: aceite.body.aulaId }, data: { dataHora: new Date(Date.now() - 3600000) } });
  assert.equal((await request(app).delete(`/api/aulas/${aceite.body.aulaId}`).set(tutor.auth)).status, 204);
  const depois = (await request(app).get('/api/pedidos').set(familia.auth)).body.find((x) => x.id === p.id);
  assert.equal(depois.status, 'ACEITO');
  assert.equal(depois.aulaId, null);
  // Pedido cancelado não aparece em "aceitos por mim"
  assert.ok(!(await request(app).get('/api/pedidos').set(tutor.auth)).body.some((x) => x.id === p.id && x.status !== 'ACEITO'));
});
