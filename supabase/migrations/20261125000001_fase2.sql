-- JUNEXA Agro · Fase 2: fincas, parcelas, campañas, cultivos, vehículos y mantenimientos.
--
-- Todas las tablas siguen las convenciones de la fase 1: organizacion_id,
-- RLS por pertenencia, auditoría con trigger, sin borrado físico (se archivan).
-- Las claves ajenas incluyen organizacion_id para que nunca se mezclen datos
-- de dos empresas aunque alguien conozca un id ajeno.

-- ---------------------------------------------------------------------------
-- Fincas
-- ---------------------------------------------------------------------------

create table fincas (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references organizaciones (id) on delete restrict,
  nombre text not null check (length(trim(nombre)) between 2 and 120),
  municipio text,
  provincia text,
  regimen text not null default 'Propia' check (regimen in ('Propia', 'Arrendada', 'Aparcería')),
  notas text,
  creado_por uuid references auth.users (id) default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  archivado_en timestamptz,
  unique (organizacion_id, id)
);

create unique index fincas_nombre_unico on fincas (organizacion_id, lower(trim(nombre))) where archivado_en is null;

-- ---------------------------------------------------------------------------
-- Parcelas (referencia SIGPAC)
-- ---------------------------------------------------------------------------

create table parcelas (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references organizaciones (id) on delete restrict,
  finca_id uuid not null,
  nombre text not null check (length(trim(nombre)) between 1 and 120),
  poligono text,
  parcela text,
  recinto text,
  superficie_ha numeric(10, 4) not null check (superficie_ha > 0 and superficie_ha < 100000),
  riego text not null default 'Goteo' check (riego in ('Secano', 'Goteo', 'Aspersión', 'Inundación')),
  creado_por uuid references auth.users (id) default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  archivado_en timestamptz,
  unique (organizacion_id, id),
  foreign key (organizacion_id, finca_id) references fincas (organizacion_id, id) on delete restrict
);

create index parcelas_finca_idx on parcelas (organizacion_id, finca_id);

-- ---------------------------------------------------------------------------
-- Campañas
-- ---------------------------------------------------------------------------

create table campanas (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references organizaciones (id) on delete restrict,
  nombre text not null check (length(trim(nombre)) between 1 and 40),
  inicio date not null,
  fin date not null,
  estado text not null default 'abierta' check (estado in ('abierta', 'cerrada')),
  creado_por uuid references auth.users (id) default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  archivado_en timestamptz,
  check (fin > inicio),
  unique (organizacion_id, id),
  unique (organizacion_id, nombre)
);

-- Solo una campaña abierta por empresa.
create unique index campanas_una_abierta on campanas (organizacion_id) where estado = 'abierta' and archivado_en is null;

-- ---------------------------------------------------------------------------
-- Cultivos: qué se planta en cada parcela en cada campaña
-- ---------------------------------------------------------------------------

create table cultivos (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references organizaciones (id) on delete restrict,
  campana_id uuid not null,
  parcela_id uuid not null,
  cultivo text not null check (length(trim(cultivo)) between 1 and 60),
  variedad text not null check (length(trim(variedad)) between 1 and 60),
  superficie_ha numeric(10, 4) not null check (superficie_ha > 0),
  fecha_siembra date,
  fecha_cosecha date,
  creado_por uuid references auth.users (id) default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  archivado_en timestamptz,
  check (fecha_cosecha is null or fecha_siembra is null or fecha_cosecha >= fecha_siembra),
  unique (organizacion_id, id),
  foreign key (organizacion_id, campana_id) references campanas (organizacion_id, id) on delete restrict,
  foreign key (organizacion_id, parcela_id) references parcelas (organizacion_id, id) on delete restrict
);

create index cultivos_campana_idx on cultivos (organizacion_id, campana_id);
create index cultivos_parcela_idx on cultivos (parcela_id, campana_id);

-- La superficie cultivada en una parcela y campaña no puede superar la de la parcela.
create or replace function comprobar_superficie_cultivos()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_parcela numeric;
  v_ocupada numeric;
  v_nombre text;
begin
  if new.archivado_en is not null then
    return new;
  end if;

  select superficie_ha, nombre into v_parcela, v_nombre
  from parcelas where id = new.parcela_id for update;

  select coalesce(sum(superficie_ha), 0) into v_ocupada
  from cultivos
  where parcela_id = new.parcela_id and campana_id = new.campana_id
    and archivado_en is null and id <> new.id;

  if v_ocupada + new.superficie_ha > v_parcela then
    raise exception 'La parcela % tiene % ha y ya hay % ha cultivadas en esa campaña. Como máximo puedes añadir % ha.',
      v_nombre, round(v_parcela, 2), round(v_ocupada, 2), round(greatest(v_parcela - v_ocupada, 0), 2)
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger cultivos_superficie
  before insert or update of superficie_ha, parcela_id, campana_id, archivado_en on cultivos
  for each row execute function comprobar_superficie_cultivos();

-- Una parcela no puede quedarse más pequeña que lo que tiene cultivado.
create or replace function comprobar_reduccion_parcela()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_max numeric;
begin
  if new.superficie_ha >= old.superficie_ha then
    return new;
  end if;
  select coalesce(max(total), 0) into v_max from (
    select sum(superficie_ha) as total from cultivos
    where parcela_id = new.id and archivado_en is null
    group by campana_id
  ) t;
  if new.superficie_ha < v_max then
    raise exception 'Hay % ha de cultivo en esta parcela. Reduce primero esos cultivos.', round(v_max, 2)
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger parcelas_reduccion
  before update of superficie_ha on parcelas
  for each row execute function comprobar_reduccion_parcela();

-- ---------------------------------------------------------------------------
-- Vehículos y maquinaria
-- ---------------------------------------------------------------------------

create table vehiculos (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references organizaciones (id) on delete restrict,
  nombre text not null check (length(trim(nombre)) between 2 and 120),
  tipo text not null default 'Tractor',
  matricula text,
  marca_modelo text,
  anio integer check (anio is null or anio between 1900 and 2100),
  contador integer not null default 0 check (contador >= 0),
  unidad text check (unidad in ('h', 'km')),
  proxima_itv date,
  vencimiento_seguro date,
  creado_por uuid references auth.users (id) default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  archivado_en timestamptz,
  unique (organizacion_id, id)
);

create table mantenimientos (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references organizaciones (id) on delete restrict,
  vehiculo_id uuid not null,
  fecha date not null check (fecha <= current_date),
  tipo text not null default 'Revisión',
  descripcion text,
  contador integer check (contador is null or contador >= 0),
  importe numeric(12, 2) not null default 0 check (importe >= 0),
  creado_por uuid references auth.users (id) default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  archivado_en timestamptz,
  unique (organizacion_id, id),
  foreign key (organizacion_id, vehiculo_id) references vehiculos (organizacion_id, id) on delete restrict
);

create index mantenimientos_vehiculo_idx on mantenimientos (organizacion_id, vehiculo_id, fecha desc);

-- Si un mantenimiento apunta un contador mayor que el del vehículo, se actualiza
-- el vehículo (queda en el histórico como una modificación del vehículo).
create or replace function actualizar_contador_vehiculo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.contador is not null and new.archivado_en is null then
    update vehiculos set contador = new.contador
    where id = new.vehiculo_id and organizacion_id = new.organizacion_id and contador < new.contador;
  end if;
  return new;
end;
$$;

create trigger mantenimientos_contador
  after insert or update of contador on mantenimientos
  for each row execute function actualizar_contador_vehiculo();

-- ---------------------------------------------------------------------------
-- Marcas de tiempo, auditoría y protección de borrado
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['fincas', 'parcelas', 'campanas', 'cultivos', 'vehiculos', 'mantenimientos'] loop
    execute format('create trigger %1$s_actualizado before update on %1$s for each row execute function tocar_actualizado_en()', t);
    perform auditar_tabla(t::regclass);
    perform proteger_borrado(t::regclass);
    execute format('alter table %I enable row level security', t);
    -- Ver: cualquier miembro. Crear y editar: administrador o encargado.
    execute format('create policy %1$s_ver on %1$s for select to authenticated using (es_miembro(organizacion_id))', t);
    if t <> 'mantenimientos' then
      execute format($p$create policy %1$s_crear on %1$s for insert to authenticated
        with check (tiene_rol(organizacion_id, array['administrador', 'encargado']::rol_miembro[]))$p$, t);
      execute format($p$create policy %1$s_editar on %1$s for update to authenticated
        using (tiene_rol(organizacion_id, array['administrador', 'encargado']::rol_miembro[]))
        with check (tiene_rol(organizacion_id, array['administrador', 'encargado']::rol_miembro[]))$p$, t);
    end if;
    execute format('grant select, insert, update on %I to authenticated', t);
  end loop;
end $$;

-- Mantenimientos: cualquier miembro puede registrarlos (el trabajador que
-- lleva el tractor al taller), pero solo administrador o encargado los corrigen.
create policy mantenimientos_crear on mantenimientos for insert to authenticated
  with check (es_miembro(organizacion_id) and creado_por = auth.uid());
create policy mantenimientos_editar on mantenimientos for update to authenticated
  using (tiene_rol(organizacion_id, array['administrador', 'encargado']::rol_miembro[]))
  with check (tiene_rol(organizacion_id, array['administrador', 'encargado']::rol_miembro[]));

-- ---------------------------------------------------------------------------
-- Nueva campaña: cierra la abierta y, si se pide, copia sus cultivos.
-- Se ejecuta con los permisos de quien llama (RLS aplica), todo o nada.
-- ---------------------------------------------------------------------------

create or replace function crear_campana(
  p_org uuid, p_nombre text, p_inicio date, p_fin date, p_copiar boolean default true
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_anterior uuid;
  v_nueva uuid;
begin
  if not tiene_rol(p_org, array['administrador', 'encargado']::rol_miembro[]) then
    raise exception 'No tienes permiso para crear campañas' using errcode = '42501';
  end if;

  select id into v_anterior from campanas
  where organizacion_id = p_org and archivado_en is null
  order by inicio desc limit 1;

  update campanas set estado = 'cerrada'
  where organizacion_id = p_org and estado = 'abierta';

  insert into campanas (organizacion_id, nombre, inicio, fin, estado)
  values (p_org, trim(p_nombre), p_inicio, p_fin, 'abierta')
  returning id into v_nueva;

  if p_copiar and v_anterior is not null then
    insert into cultivos (organizacion_id, campana_id, parcela_id, cultivo, variedad, superficie_ha, fecha_siembra)
    select c.organizacion_id, v_nueva, c.parcela_id, c.cultivo, c.variedad, c.superficie_ha, c.fecha_siembra
    from cultivos c
    join parcelas p on p.id = c.parcela_id and p.archivado_en is null
    where c.campana_id = v_anterior and c.archivado_en is null;
  end if;

  return v_nueva;
end;
$$;

revoke execute on function crear_campana(uuid, text, date, date, boolean) from public, anon;
grant execute on function crear_campana(uuid, text, date, date, boolean) to authenticated;
revoke execute on function comprobar_superficie_cultivos() from public, anon, authenticated;
revoke execute on function comprobar_reduccion_parcela() from public, anon, authenticated;
revoke execute on function actualizar_contador_vehiculo() from public, anon, authenticated;
revoke all on fincas, parcelas, campanas, cultivos, vehiculos, mantenimientos from anon;
