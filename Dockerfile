# ============================================
# Minimal Dockerfile for Next.js + SQLite
# Uses standalone output for smaller image (~120MB)
# ============================================

# Stage 1: Dependencies
FROM node:24-alpine AS deps

RUN apk add --no-cache python3 make g++ sqlite sqlite-dev
RUN corepack enable && corepack prepare pnpm@9.0.0 --activate

WORKDIR /app
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile

# Stage 2: Build application
FROM node:24-alpine AS builder

RUN apk add --no-cache python3 make g++ sqlite sqlite-dev
RUN corepack enable && corepack prepare pnpm@9.0.0 --activate

WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

RUN pnpm run build

# Install production dependencies and rebuild native modules
RUN pnpm prune --prod && \
    pnpm rebuild better-sqlite3 && \
    # Add nodemailer since it's not in dependencies but needed
    pnpm add nodemailer

# Stage 3: Runner (minimal)
FROM node:24-alpine AS runner

# Only runtime libraries
RUN apk add --no-cache sqlite-libs libstdc++ wget

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=5000
ENV HOSTNAME="0.0.0.0"

RUN mkdir -p /app/data

# Copy static files and public
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

# Copy standalone and extract app files
COPY --from=builder /app/.next/standalone /tmp/standalone

# Copy server.js and .next from the correct location
RUN if [ -f "/tmp/standalone/workspace/projects/server.js" ]; then \
      cp /tmp/standalone/workspace/projects/server.js /app/; \
      cp -r /tmp/standalone/workspace/projects/.next /app/; \
    elif [ -f "/tmp/standalone/server.js" ]; then \
      cp /tmp/standalone/server.js /app/; \
      cp -r /tmp/standalone/.next /app/; \
    else \
      echo "ERROR: Cannot find server.js in standalone output" && exit 1; \
    fi && \
    rm -rf /tmp/standalone

# Copy production node_modules with native modules from builder
COPY --from=builder /app/node_modules ./node_modules

VOLUME ["/app/data"]

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:5000 || exit 1

CMD ["node", "server.js"]
