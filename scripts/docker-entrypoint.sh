#!/bin/sh
set -e

if [ -n "$DATABASE_URL" ]; then
  echo "[entrypoint] Syncing Prisma schema to PostgreSQL..."
  node ./node_modules/prisma/build/index.js db push --skip-generate
fi

echo "[entrypoint] Starting ReferMatch Next.js server..."
exec node server.js
