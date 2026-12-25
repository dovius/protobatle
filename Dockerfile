FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY src ./src
COPY scripts/build.mjs ./scripts/
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3100 DATA_DIR=/app/data MEDIA_DIR=/app/media BACKUP_DIR=/app/backups
RUN mkdir data media backups && chown node:node data media backups
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY src/shared ./src/shared
COPY src/server ./src/server
COPY scripts/content.ts ./scripts/
COPY migrations ./migrations
COPY content/kaledos-2026 ./content/kaledos-2026
COPY content/seimos-kaledos-2026 ./content/seimos-kaledos-2026
COPY content/demo ./content/demo
USER node
RUN node scripts/content.ts check
RUN node scripts/content.ts check content/seimos-kaledos-2026
RUN node scripts/content.ts check content/demo
EXPOSE 3100
HEALTHCHECK --interval=20s --timeout=5s --start-period=15s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:3100/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","src/server/main.ts"]
