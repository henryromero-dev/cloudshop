FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build
COPY angular.json tsconfig.json tsconfig.app.json ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production \
    PORT=4000
WORKDIR /app
# The SSR bundle already includes express and the proxy, so no node_modules are needed at runtime.
COPY --from=build --chown=node:node /app/dist/cloudshop ./dist/cloudshop
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD nc -z 127.0.0.1 4000 || exit 1
# The healthcheck only tests the port: Angular rejects requests whose Host is not in ALLOWED_HOSTS.
# ALLOWED_HOSTS: comma separated hostnames this server answers for. API_URL: address of the API (default http://localhost:3100).
CMD ["node", "dist/cloudshop/server/server.mjs"]
