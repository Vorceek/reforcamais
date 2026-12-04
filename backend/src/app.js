import express from 'express';
import cors from 'cors';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { authRouter, requireAuth } from './auth.js';
import { router } from './routes.js';

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Render fica atrás de um proxy: rate limit precisa do IP real
app.use(cors({ origin: (process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim()).filter(Boolean) }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRouter);
app.use('/api', requireAuth, router);

app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada' }));

const ERROS_PRISMA = {
  P2025: [404, 'Registro não encontrado'],
  P2002: [409, 'Registro já existe'],
  P2003: [400, 'Referência inválida'],
};

app.use((err, req, res, _next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({ erro: 'Dados inválidos', detalhes: err.issues.map((i) => ({ campo: i.path.join('.'), mensagem: i.message })) });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && ERROS_PRISMA[err.code]) {
    const [status, erro] = ERROS_PRISMA[err.code];
    return res.status(status).json({ erro });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido' });
  if (err.type === 'entity.too.large') return res.status(413).json({ erro: 'Requisição muito grande' });
  console.error(err);
  res.status(500).json({ erro: 'Erro interno' });
});
