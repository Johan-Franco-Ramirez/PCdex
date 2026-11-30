FROM node:24-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY prisma ./prisma
RUN DATABASE_URL='mysql://pcdex:unused@localhost:3306/pcdex' npm run prisma:generate
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY scripts/migration-safety.ts scripts/run-prisma-safely.ts ./scripts/
COPY api/ejemplos/catalogo-verificado.json ./api/ejemplos/catalogo-verificado.json
COPY data/README.md ./data/README.md
ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["node", "dist/src/server.js"]
