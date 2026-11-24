-- JUNEXA Agro · Fase 1: base multi-empresa, roles, auditoría y borrado lógico.
--
-- Convenciones para todas las tablas de negocio (fases siguientes):
--   * columna organizacion_id uuid not null references organizaciones(id)
--   * columnas creado_por, creado_en, actualizado_en, archivado_en
--   * RLS activado con políticas basadas en es_miembro()/tiene_rol()
--   * trigger de auditoría: select auditar_tabla('nombre_tabla');
--   * los registros se archivan (archivado_en) en lugar de borrarse

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------

create type rol_miembro as enum ('administrador', 'encargado', 'trabajador');

-- ---------------------------------------------------------------------------
-- Organizaciones (empresas) y miembros
-- ---------------------------------------------------------------------------

create table organizaciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) between 2 and 120),
  nif text,
  creado_por uuid references auth.users (id) default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  archivado_en timestamptz
);

create table miembros (
  organizacion_id uuid not null references organizaciones (id) on delete restrict,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  rol rol_miembro not null default 'trabajador',
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (organizacion_id, usuario_id)
);

create index miembros_usuario_idx on miembros (usuario_id);

-- ---------------------------------------------------------------------------
-- Funciones de seguridad (security definer para evitar recursión en RLS)
-- ---------------------------------------------------------------------------

create or replace function es_miembro(org uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from miembros m
    where m.organizacion_id = org and m.usuario_id = auth.uid()
  );
$$;

create or replace function tiene_rol(org uuid, roles rol_miembro[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from miembros m
    where m.organizacion_id = org
      and m.usuario_id = auth.uid()
      and m.rol = any (roles)
  );
$$;

-- Crea una empresa y añade a quien la crea como administrador.
create or replace function crear_organizacion(p_nombre text, p_nif text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión para crear una empresa';
  end if;

  insert into organizaciones (nombre, nif, creado_por)
  values (trim(p_nombre), nullif(trim(p_nif), ''), auth.uid())
  returning id into v_id;

  insert into miembros (organizacion_id, usuario_id, rol)
  values (v_id, auth.uid(), 'administrador');

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Marca de tiempo de actualización
-- ---------------------------------------------------------------------------

create or replace function tocar_actualizado_en()
returns trigger
language plpgsql
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

create trigger organizaciones_actualizado
  before update on organizaciones
  for each row execute function tocar_actualizado_en();

create trigger miembros_actualizado
  before update on miembros
  for each row execute function tocar_actualizado_en();

-- ---------------------------------------------------------------------------
-- Auditoría
-- ---------------------------------------------------------------------------

create table auditoria (
  id bigint generated always as identity primary key,
  organizacion_id uuid references organizaciones (id) on delete restrict,
  ocurrido_en timestamptz not null default now(),
  usuario_id uuid default auth.uid(),
  tabla text not null,
  registro_id text,
  operacion text not null check (operacion in ('crear', 'modificar', 'archivar', 'restaurar', 'eliminar')),
  datos_antes jsonb,
  datos_despues jsonb
);

create index auditoria_org_fecha_idx on auditoria (organizacion_id, ocurrido_en desc);
create index auditoria_registro_idx on auditoria (tabla, registro_id);

-- Trigger genérico. Detecta la organización por la columna organizacion_id
-- (o por id en la propia tabla organizaciones) y clasifica el cambio.
create or replace function registrar_auditoria()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_antes jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_despues jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_fila jsonb := coalesce(v_despues, v_antes);
  v_org uuid;
  v_registro text;
  v_operacion text;
begin
  if tg_table_name = 'organizaciones' then
    v_org := (v_fila ->> 'id')::uuid;
  else
    v_org := (v_fila ->> 'organizacion_id')::uuid;
  end if;

  v_registro := coalesce(
    v_fila ->> 'id',
    concat_ws(':', v_fila ->> 'organizacion_id', v_fila ->> 'usuario_id')
  );

  if tg_op = 'INSERT' then
    v_operacion := 'crear';
  elsif tg_op = 'DELETE' then
    v_operacion := 'eliminar';
  elsif (v_antes ->> 'archivado_en') is null and (v_despues ->> 'archivado_en') is not null then
    v_operacion := 'archivar';
  elsif (v_antes ->> 'archivado_en') is not null and (v_despues ->> 'archivado_en') is null then
    v_operacion := 'restaurar';
  else
    -- Una actualización que no cambia nada no deja rastro.
    if (v_antes - 'actualizado_en') = (v_despues - 'actualizado_en') then
      return new;
    end if;
    v_operacion := 'modificar';
  end if;

  insert into auditoria (organizacion_id, usuario_id, tabla, registro_id, operacion, datos_antes, datos_despues)
  values (v_org, auth.uid(), tg_table_name, v_registro, v_operacion, v_antes, v_despues);

  return coalesce(new, old);
end;
$$;

-- Atajo para activar la auditoría en una tabla.
create or replace function auditar_tabla(p_tabla regclass)
returns void
language plpgsql
as $$
begin
  execute format(
    'create trigger auditoria_%1$s after insert or update or delete on %2$s
       for each row execute function registrar_auditoria()',
    replace(p_tabla::text, '.', '_'), p_tabla
  );
end;
$$;

-- Impide el borrado físico en tablas con registros económicos o documentales.
create or replace function impedir_borrado_fisico()
returns trigger
language plpgsql
as $$
begin
  raise exception 'No se permite eliminar registros de %. Archívalo en su lugar.', tg_table_name
    using errcode = 'P0001';
end;
$$;

create or replace function proteger_borrado(p_tabla regclass)
returns void
language plpgsql
as $$
begin
  execute format(
    'create trigger sin_borrado_%1$s before delete on %2$s
       for each row execute function impedir_borrado_fisico()',
    replace(p_tabla::text, '.', '_'), p_tabla
  );
end;
$$;

-- El histórico nunca se modifica ni se borra.
create or replace function auditoria_inmutable()
returns trigger
language plpgsql
as $$
begin
  raise exception 'El histórico de operaciones no se puede modificar';
end;
$$;

create trigger auditoria_sin_cambios
  before update or delete on auditoria
  for each row execute function auditoria_inmutable();

select auditar_tabla('organizaciones');
select auditar_tabla('miembros');
select proteger_borrado('organizaciones');

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table organizaciones enable row level security;
alter table miembros enable row level security;
alter table auditoria enable row level security;

-- Organizaciones: los miembros la ven; solo administradores la editan.
-- Se crean únicamente mediante crear_organizacion().
create policy organizaciones_ver on organizaciones
  for select to authenticated
  using (es_miembro(id));

create policy organizaciones_editar on organizaciones
  for update to authenticated
  using (tiene_rol(id, array['administrador']::rol_miembro[]))
  with check (tiene_rol(id, array['administrador']::rol_miembro[]));

-- Miembros: cada miembro ve a los de su empresa; los administradores gestionan.
create policy miembros_ver on miembros
  for select to authenticated
  using (es_miembro(organizacion_id));

create policy miembros_alta on miembros
  for insert to authenticated
  with check (tiene_rol(organizacion_id, array['administrador']::rol_miembro[]));

create policy miembros_editar on miembros
  for update to authenticated
  using (tiene_rol(organizacion_id, array['administrador']::rol_miembro[]))
  with check (tiene_rol(organizacion_id, array['administrador']::rol_miembro[]));

create policy miembros_baja on miembros
  for delete to authenticated
  using (tiene_rol(organizacion_id, array['administrador']::rol_miembro[]));

-- Auditoría: solo la consulta el administrador; se escribe solo por trigger.
create policy auditoria_ver on auditoria
  for select to authenticated
  using (tiene_rol(organizacion_id, array['administrador']::rol_miembro[]));

grant usage on type rol_miembro to authenticated;
grant select, update on organizaciones to authenticated;
grant select, insert, update, delete on miembros to authenticated;
grant select on auditoria to authenticated;
grant execute on function crear_organizacion(text, text) to authenticated;
grant execute on function es_miembro(uuid) to authenticated;
grant execute on function tiene_rol(uuid, rol_miembro[]) to authenticated;

revoke execute on function auditar_tabla(regclass) from public;
revoke execute on function proteger_borrado(regclass) from public;
