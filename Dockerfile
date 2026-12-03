FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=development
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY backend ./backend
COPY modelo.js index.html estilos.css app.js auth-client.js inventory-client.js orders-client.js sales-client.js finance-client.js reports-client.js dashboard-client.js date-formatter.js ./
USER node
EXPOSE 3000
CMD ["node", "backend/server-docker.js"]
