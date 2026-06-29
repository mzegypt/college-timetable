#!/bin/sh
set -e

DB_PATH="${DATABASE_URL#file:}"
DATA_DIR=$(dirname "$DB_PATH")
mkdir -p "$DATA_DIR"

# Northflank (and other platforms) mount volumes with root-owned paths.
if [ -d "$DATA_DIR" ] && [ ! -w "$DATA_DIR" ]; then
  chown -R node:node "$DATA_DIR" 2>/dev/null || chown -R "$(id -u):$(id -g)" "$DATA_DIR"
fi

npx prisma migrate deploy

SEED_MARKER="$DATA_DIR/.seeded"
if [ "$SEED_DATABASE" = "true" ] && [ ! -f "$SEED_MARKER" ]; then
  echo "Seeding database..."
  npx tsx prisma/seed.ts
  touch "$SEED_MARKER"
fi

exec node dist/index.js
