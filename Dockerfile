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
USER node
CMD ["node", "services/api/src/server.js"]
