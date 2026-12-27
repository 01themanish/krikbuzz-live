FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
COPY server/package.json ./server/
COPY client/package.json ./client/
RUN if [ -f package-lock.json ]; then npm ci --omit=dev -w server; else npm install --omit=dev -w server; fi
COPY --chown=node:node server/src ./server/src
COPY --chown=node:node server/scripts/admin.js ./server/scripts/admin.js
USER node
WORKDIR /app/server
CMD ["node","src/server.js"]
