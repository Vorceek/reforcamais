import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from './db.js';

const scryptAsync = promisify(scrypt);
const SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 32) {
  throw new Error('JWT_SECRET ausente ou com menos de 32 caracteres');
}
// Em produção o cadastro precisa de convite: sem isso qualquer pessoa leria dados de alunos.
if (process.env.NODE_ENV === 'production' && !process.env.REGISTER_CODE) {
  throw new Error('REGISTER_CODE obrigatório em produção');
}

export async function hashSenha(senha) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(senha, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export async function conferirSenha(senha, guardado) {
  const [saltHex, hashHex] = guardado.split(':');
  const hash = await scryptAsync(senha, Buffer.from(saltHex, 'hex'), 64);
  return timingSafeEqual(hash, Buffer.from(hashHex, 'hex'));
}

const assinar = (tutor) =>
  jwt.sign({ sub: tutor.id, nome: tutor.nome }, SECRET, { algorithm: 'HS256', expiresIn: '8h' });

export function requireAuth(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) return res.status(401).json({ erro: 'Token ausente' });
  try {
    const payload = jwt.verify(token, SECRET, { algorithms: ['HS256'] });
    req.user = { id: Number(payload.sub), nome: payload.nome };
    next();
  } catch {
    res.status(401).json({ erro: 'Token inválido ou expirado' });
  }
}

const email = z.email().max(200).transform((e) => e.toLowerCase());
const registerSchema = z.object({
  nome: z.string().trim().min(2).max(120),
  email,
  senha: z.string().min(8).max(200),
  codigo: z.string().optional(),
});
const loginSchema = z.object({ email, senha: z.string().min(1).max(200) });

export const authRouter = Router();
// 10 tentativas com erro a cada 15 min por IP; logins bem-sucedidos não contam (vários tutores na mesma rede).
authRouter.use(
  rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true, standardHeaders: 'draft-8', legacyHeaders: false }),
);

authRouter.post('/register', async (req, res) => {
  const { nome, email, senha, codigo } = registerSchema.parse(req.body);
  if (process.env.REGISTER_CODE && codigo !== process.env.REGISTER_CODE) {
    return res.status(403).json({ erro: 'Código de convite inválido' });
  }
  const tutor = await prisma.tutor.create({ data: { nome, email, senhaHash: await hashSenha(senha) } });
  res.status(201).json({ token: assinar(tutor), tutor });
});

authRouter.post('/login', async (req, res) => {
  const { email, senha } = loginSchema.parse(req.body);
  const tutor = await prisma.tutor.findUnique({ where: { email }, omit: { senhaHash: false } });
  if (!tutor || !(await conferirSenha(senha, tutor.senhaHash))) {
    return res.status(401).json({ erro: 'Credenciais inválidas' });
  }
  const { senhaHash: _, ...publico } = tutor;
  res.json({ token: assinar(tutor), tutor: publico });
});
