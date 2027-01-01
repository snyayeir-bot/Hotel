FROM node:24-slim

WORKDIR /app

# Copy the zero-dependency Hotel Management System (UI + REST API + SQLite)
COPY preview ./preview

ENV PORT=10000
EXPOSE 10000

CMD ["node", "preview/server.js"]
