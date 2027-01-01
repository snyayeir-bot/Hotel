# Stage 1: Build the real React + Vite + Tailwind frontend
FROM node:24-slim AS frontend-builder

WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend ./
RUN npm run build

# Stage 2: Runtime server serving the built React UI + REST API + SQLite
FROM node:24-slim

WORKDIR /app
COPY preview ./preview
COPY --from=frontend-builder /app/frontend/dist ./public

ENV PORT=10000
ENV PUBLIC_DIR=/app/public
EXPOSE 10000

CMD ["node", "preview/server.js"]
