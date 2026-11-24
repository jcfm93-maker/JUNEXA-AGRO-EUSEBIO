-- Imitación mínima del entorno de Supabase (roles y esquema auth) para probar
-- las migraciones en un Postgres normal. No se usa en producción.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema auth;
create table auth.users (id uuid primary key, email text);
grant usage on schema auth to authenticated, anon;
grant usage on schema public to authenticated, anon;

create function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
