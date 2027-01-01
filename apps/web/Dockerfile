# Build from the repository root: docker build -f apps/web/Dockerfile .
FROM node:26-alpine AS build
RUN npm install --global pnpm@12.21.0
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile \
  && pnpm exec turbo run build --filter=@sosaic/web...

FROM nginx:1.30-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 80
