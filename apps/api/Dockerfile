# Build from the repository root: docker build -f apps/api/Dockerfile .
FROM node:26-alpine AS build
RUN npm install --global pnpm@12.21.0
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile \
  && pnpm exec turbo run build --filter=@sosaic/api... \
  && pnpm deploy --filter=@sosaic/api --prod /app

FROM node:26-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app .
USER node
EXPOSE 3000
HEALTHCHECK CMD wget --quiet --spider http://localhost:3000/api/health || exit 1
CMD ["node", "dist/main.js"]
