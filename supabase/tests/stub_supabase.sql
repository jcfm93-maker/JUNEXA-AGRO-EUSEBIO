-- Imitación mínima del entorno de Supabase (roles y esquema auth) para probar
-- las migraciones en un Postgres normal. No se usa en producción.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, email text);
grant usage on schema auth to authenticated, anon;
grant usage on schema public to authenticated, anon;

create function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
