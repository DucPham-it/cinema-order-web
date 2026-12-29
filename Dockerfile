FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY packages ./packages
COPY contracts ./contracts
COPY services ./services
COPY database ./database
COPY scripts ./scripts
COPY apps/web/vercel-config.mjs ./apps/web/vercel-config.mjs
COPY apps/web/src/features/seatmap/seat-websocket-url.js ./apps/web/src/features/seatmap/seat-websocket-url.js
RUN mkdir -p /sandbox/master /sandbox/db /sandbox/initialize /sandbox/api /sandbox/payment /sandbox/notification && chown -R node:node /sandbox
USER node
CMD ["node", "services/api/src/server.js"]
