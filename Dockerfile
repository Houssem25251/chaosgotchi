FROM node:22-alpine
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY server.js tracing.js ./

ENV NODE_ENV=production DATA_DIR=/data
RUN mkdir /data && chown node:node /data
USER node

EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "-r", "./tracing.js", "server.js"]