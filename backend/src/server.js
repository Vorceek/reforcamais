import { app } from './app.js';
import { prisma } from './db.js';

const port = Number(process.env.PORT) || 3000;
const server = app.listen(port, () => console.log(`API Reforça+ ouvindo na porta ${port}`));

// No container o Node é o PID 1 e ignora SIGTERM por padrão: encerra limpo nos deploys do Render.
process.on('SIGTERM', () => {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
});
