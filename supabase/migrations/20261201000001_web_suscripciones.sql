-- JUNEXA AGRO · Web comercial: suscripciones de Stripe, interesados y avisos de soporte.
--
-- Estas tablas son de la plataforma (no de una empresa cliente). Solo las escribe el
-- servidor con la clave secreta de Supabase (webhook de Stripe y formularios de la web)
-- y solo las leen los administradores de la plataforma.

-- Administradores de la plataforma (el dueño de JUNEXA AGRO).
create table plataforma_admins (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now()
);

create or replace function es_admin_plataforma()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from plataforma_admins where usuario_id = auth.uid());
$$;

-- Una fila por suscripción de Stripe. organizacion_id se rellena cuando el cliente
-- crea su cuenta en la app con el mismo correo.
create table suscripciones (
  id uuid primary key default gen_random_uuid(),
  stripe_subscription_id text not null unique,
  stripe_customer_id text not null,
  email text not null,
  nombre text,
  telefono text,
  plan text not null check (plan in ('basico', 'equipo')),
  max_usuarios int not null check (max_usuarios > 0),
  -- Estado tal como lo da Stripe: trialing, active, past_due, canceled, unpaid, incomplete…
  estado text not null,
  fin_periodo timestamptz,
  cancela_al_final boolean not null default false,
  -- Acceso manual: null = según el pago; true/false = el administrador lo fuerza.
  acceso_forzado boolean,
  organizacion_id uuid references organizaciones (id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index suscripciones_email_idx on suscripciones (lower(email));
create index suscripciones_org_idx on suscripciones (organizacion_id);

-- ¿Tiene acceso esta suscripción? Pagando (o en prueba), salvo que el administrador lo fuerce.
create or replace function suscripcion_da_acceso(s suscripciones)
returns boolean
language sql
immutable
as $$
  select coalesce(s.acceso_forzado, s.estado in ('trialing', 'active'));
$$;

-- ¿Tiene acceso la empresa? La usa la app para dejar entrar o no.
create or replace function organizacion_tiene_acceso(org uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from suscripciones s
    where s.organizacion_id = org and suscripcion_da_acceso(s)
  );
$$;

-- Personas que dejan su teléfono en la web para que les llamen.
create table interesados (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) between 2 and 120),
  telefono text not null check (length(trim(telefono)) between 6 and 30),
  zona text,
  hectareas text,
  cultivos text,
  hora_llamada text,
  -- nuevo · llamado · cliente · descartado
  estado text not null default 'nuevo',
  notas text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- Avisos de soporte de clientes.
create table avisos_soporte (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  tema text not null,
  mensaje text not null check (length(trim(mensaje)) between 3 and 5000),
  -- abierto · en_curso · resuelto
  estado text not null default 'abierto',
  respuesta text,
  suscripcion_id uuid references suscripciones (id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- Seguridad: nadie con la clave pública puede leer ni escribir; solo los administradores
-- de la plataforma leen y actualizan. El servidor escribe con la clave secreta (salta RLS).
alter table plataforma_admins enable row level security;
alter table suscripciones enable row level security;
alter table interesados enable row level security;
alter table avisos_soporte enable row level security;

create policy plataforma_admins_ver on plataforma_admins for select using (es_admin_plataforma());

create policy suscripciones_ver on suscripciones for select using (es_admin_plataforma());
create policy suscripciones_editar on suscripciones for update using (es_admin_plataforma());

create policy interesados_ver on interesados for select using (es_admin_plataforma());
create policy interesados_editar on interesados for update using (es_admin_plataforma());

create policy avisos_ver on avisos_soporte for select using (es_admin_plataforma());
create policy avisos_editar on avisos_soporte for update using (es_admin_plataforma());

revoke all on plataforma_admins, suscripciones, interesados, avisos_soporte from anon;
revoke execute on function es_admin_plataforma() from anon;
revoke execute on function organizacion_tiene_acceso(uuid) from anon;
