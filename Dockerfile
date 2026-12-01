# Multi-stage Dockerfile for MovieFinder (Client + Server)
# Stage 1: Build client (Vite) and install server deps
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files first for better caching
COPY package*.json ./
COPY client/package*.json ./client/ 2>/dev/null || true

# Install all dependencies (including devDependencies for build)
RUN npm ci

# Copy source code
COPY . .

# Build client (outputs to /app/dist per vite.config.js)
RUN npm run build

# Stage 2: Production runtime
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Copy package files and install production deps only
COPY package*.json ./
RUN npm ci --omit=dev

# Copy built client assets from builder
COPY --from=builder /app/dist ./dist

# Copy server source code
COPY server ./server

# Expose server port (internal only, not bound to host)
EXPOSE 5000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:5000/api/health || exit 1

# Run server
CMD ["node", "server/index.js"]