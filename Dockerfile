FROM node:20-alpine

# sqlite3 may need native compilation when a prebuilt binary is unavailable.
RUN apk add --no-cache python3 make g++

WORKDIR /app

# Install backend dependencies first for better layer caching.
COPY strive-app/package*.json ./strive-app/
RUN cd strive-app && npm ci --omit=dev

COPY strive-app ./strive-app
COPY public ./public

# SQLite database is stored in the mounted /app/data volume.
RUN mkdir -p /app/data

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/app/data/strive.db

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/health >/dev/null || exit 1

CMD ["node", "strive-app/server.js"]
