# ---- build stage (front React/Vite) ----
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Em produção, front e API compartilham a origem: a API fica em /api.
ENV VITE_API_URL=/api
RUN npm run build

# ---- runtime (API + estático, um só processo) ----
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV RPG_API_PORT=3001
# O backend usa só módulos nativos do Node (inclui o node:sqlite) — sem deps de runtime.
COPY backend ./backend
COPY --from=build /app/dist ./dist
EXPOSE 3001
CMD ["node", "backend/server.js"]
