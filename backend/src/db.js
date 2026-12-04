import { PrismaClient } from '@prisma/client';

// senhaHash nunca sai em consultas, a não ser que seja pedido explicitamente (login).
export const prisma = new PrismaClient({ omit: { tutor: { senhaHash: true } } });
