FROM node:22-slim
# Prisma precisa do OpenSSL na imagem slim
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma
# postinstall roda "prisma generate" aqui dentro, já no Linux
RUN npm ci --omit=dev && chown -R node:node /app
COPY src ./src
USER node
ENV NODE_ENV=production
EXPOSE 3000
# Aplica as migrations pendentes e sobe a API
CMD ["sh", "-c", "npx prisma migrate deploy && exec node src/server.js"]
