#!/usr/bin/env bash
# Aplica las migraciones sobre una base de datos vacía de Postgres y ejecuta las pruebas SQL.
# Uso: DATABASE_URL=postgres://postgres@localhost:5432/postgres scripts/test-db.sh
set -euo pipefail

: "${DATABASE_URL:?Define DATABASE_URL apuntando a un Postgres vacío}"
cd "$(dirname "$0")/.."

DB="junexa_test_$$"
psql "$DATABASE_URL" -qc "create database $DB"
trap 'psql "$DATABASE_URL" -qc "drop database if exists $DB" >/dev/null' EXIT

TEST_URL=$(printf "%s" "$DATABASE_URL" | sed -E "s#^(postgres(ql)?://[^/]*)/[^?]*#\1/$DB#")
run() { psql "$TEST_URL" -q -v ON_ERROR_STOP=1 -f "$1"; }

run supabase/tests/stub_supabase.sql
for f in supabase/migrations/*.sql; do run "$f"; done
for f in supabase/tests/fase*.sql; do run "$f"; done
