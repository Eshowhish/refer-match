#!/bin/sh
set -e

if [ -n "$DATABASE_URL" ]; then
  echo "[entrypoint] Syncing Prisma schema to PostgreSQL..."
  /prisma-cli/node_modules/.bin/prisma db push --skip-generate --schema=./prisma/schema.prisma
fi

echo "[entrypoint] Starting ReferMatch Next.js server..."
exec node server.js
