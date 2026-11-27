FROM node:20-alpine

# Install build dependencies required to compile native sqlite3 bindings
RUN apk add --no-cache python3 make g++

WORKDIR /app

# Install backend dependencies first to leverage Docker layer caching
COPY strive-app/package*.json ./strive-app/
RUN cd strive-app && npm ci --omit=dev

# Copy backend and frontend files
COPY strive-app ./strive-app
COPY public ./public

# Ensure directory exists for SQLite database inside the container
RUN mkdir -p /app/data

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/app/data/strive.db

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/health || exit 1

CMD ["node", "strive-app/server.js"]