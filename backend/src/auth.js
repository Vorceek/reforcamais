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
// Em produção o cadastro de tutor precisa de convite: sem isso qualquer pessoa leria dados de alunos.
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

const assinar = (conta) =>
  jwt.sign({ sub: conta.id, nome: conta.nome, perfil: conta.perfil }, SECRET, { algorithm: 'HS256', expiresIn: '8h' });

export function requireAuth(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) return res.status(401).json({ erro: 'Token ausente' });
  try {
    const payload = jwt.verify(token, SECRET, { algorithms: ['HS256'] });
    // Tokens emitidos antes do perfil existir pertencem a tutores (só havia tutores).
    req.user = { id: Number(payload.sub), nome: payload.nome, perfil: payload.perfil ?? 'TUTOR' };
    next();
  } catch {
    res.status(401).json({ erro: 'Token inválido ou expirado' });
  }
}

export const soTutor = (req, res, next) =>
  req.user.perfil === 'TUTOR' ? next() : res.status(403).json({ erro: 'Ação disponível apenas para tutores' });
export const soResponsavel = (req, res, next) =>
  req.user.perfil === 'RESPONSAVEL' ? next() : res.status(403).json({ erro: 'Ação disponível apenas para responsáveis' });

const email = z.email().max(200).transform((e) => e.toLowerCase());
const registerSchema = z.object({
  nome: z.string().trim().min(2).max(120),
  email,
  senha: z.string().min(8).max(200),
  perfil: z.enum(['TUTOR', 'RESPONSAVEL']).default('TUTOR'),
  codigo: z.string().optional(),
});
const loginSchema = z.object({ email, senha: z.string().min(1).max(200) });

export const authRouter = Router();
// 10 tentativas com erro a cada 15 min por IP; logins bem-sucedidos não contam (vários tutores na mesma rede).
authRouter.use(
  rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true, standardHeaders: 'draft-8', legacyHeaders: false }),
);

// Cadastros contam mesmo quando dão certo: evita criação de contas em massa (o limite é alto nos testes e no CI).
const limiteCadastro = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.REGISTER_LIMIT) || 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { erro: 'Muitos cadastros a partir desta rede. Tente novamente mais tarde.' },
});

authRouter.post('/register', limiteCadastro, async (req, res) => {
  const { nome, email, senha, perfil, codigo } = registerSchema.parse(req.body);
  // Famílias se cadastram livremente; tutores precisam do convite da coordenação.
  if (perfil === 'TUTOR' && process.env.REGISTER_CODE && codigo !== process.env.REGISTER_CODE) {
    return res.status(403).json({ erro: 'Código de convite inválido' });
  }
  const conta = await prisma.tutor.create({ data: { nome, email, perfil, senhaHash: await hashSenha(senha) } });
  res.status(201).json({ token: assinar(conta), tutor: conta });
});

authRouter.post('/login', async (req, res) => {
  const { email, senha } = loginSchema.parse(req.body);
  const conta = await prisma.tutor.findUnique({ where: { email }, omit: { senhaHash: false } });
  if (!conta || !(await conferirSenha(senha, conta.senhaHash))) {
    return res.status(401).json({ erro: 'Credenciais inválidas' });
  }
  const { senhaHash: _, ...publico } = conta;
  res.json({ token: assinar(conta), tutor: publico });
});
