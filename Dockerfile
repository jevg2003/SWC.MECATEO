# Production image (Dokploy): one replica, migrations run before the server starts.
# Build:  docker build -t cafe-mvp .
# Run:    docker run -p 3000:3000 --env-file .env.production cafe-mvp

# Debian, not Alpine: onnxruntime-node (local embeddings) needs glibc.
FROM node:24-slim AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
# The embeddings model (~130 MB) is part of the image: no download at runtime, cached while dependencies do not change.
COPY scripts/fetch-model.mjs ./scripts/fetch-model.mjs
RUN node scripts/fetch-model.mjs /app/models
# Next's standalone trace misses the packages the embeddings library loads at runtime: copy them from the locked
# install (the app resolves them from /app/node_modules). The build fails here if one of them moves.
RUN T=$(echo node_modules/.pnpm/@huggingface+transformers@*/node_modules) \
  && O=$(echo node_modules/.pnpm/onnxruntime-node@*/node_modules) \
  && mkdir -p /app/native/@huggingface \
  && cp -rL $T/@huggingface/jinja $T/@huggingface/tokenizers /app/native/@huggingface/ \
  && cp -rL $O/onnxruntime-node $O/onnxruntime-common /app/native/ \
  && cp -rL node_modules/unpdf /app/native/ \
  && rm -rf /app/native/onnxruntime-node/bin/napi-v6/darwin /app/native/onnxruntime-node/bin/napi-v6/win32

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Produces .next/standalone with its own server.js (see next.config.ts).
ENV NEXT_OUTPUT=standalone
RUN pnpm build

FROM node:24-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV RAG_MODEL_CACHE=/app/models

COPY --from=deps --chown=node:node /app/models ./models
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=deps --chown=node:node /app/native ./node_modules
# Migrations run before the server on every start (F0-2 option A: drizzle/ and drizzle-orm come with the standalone trace).
COPY --from=builder --chown=node:node /app/scripts/migrate.mjs ./scripts/migrate.mjs
# PDFs are read in a child process the standalone trace knows nothing about (its package, unpdf, is copied above).
COPY --from=builder --chown=node:node /app/scripts/pdf-extract.mjs ./scripts/pdf-extract.mjs

# Non-root user. Secrets (DATABASE_URL, CF_ACCESS_*, ...) are passed at runtime, never baked into the image.
USER node
EXPOSE 3000
# sh -c so a failed migration stops the container instead of starting on an old schema.
CMD ["sh", "-c", "node scripts/migrate.mjs && exec node server.js"]
