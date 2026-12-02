-- Esquema de JUNEXA Agro. Ejecutar en Supabase > SQL Editor.
-- Cada usuario ve solo sus propios datos (Row Level Security por user_id).

create extension if not exists pgcrypto;

create or replace function public.crear_tabla_usuario(nombre text, columnas text) returns void
language plpgsql as $$
begin
  execute format(
    'create table if not exists public.%I (
       id uuid primary key default gen_random_uuid(),
       user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
       created_at timestamptz not null default now(),
       %s
     )', nombre, columnas);
  execute format('alter table public.%I enable row level security', nombre);
  execute format('drop policy if exists "propietario" on public.%I', nombre);
  execute format('create policy "propietario" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', nombre);
  execute format('create index if not exists %I on public.%I (user_id, created_at desc)', nombre || '_user_idx', nombre);
end $$;

select public.crear_tabla_usuario('parcelas', $c$
  nombre text not null,
  ref_sigpac text,
  provincia int, municipio int, agregado int, zona int, poligono int, parcela int,
  recintos int,
  geom jsonb not null,
  superficie_ha numeric(12,4)
$c$);

select public.crear_tabla_usuario('sectores', $c$
  parcela_id uuid not null references public.parcelas(id) on delete cascade,
  nombre text not null,
  cultivo text,
  color text,
  fecha_plantacion date,
  geom jsonb not null,
  superficie_ha numeric(12,4)
$c$);

select public.crear_tabla_usuario('gastos', $c$
  fecha date not null,
  proveedor text,
  concepto text not null,
  categoria text,
  importe numeric(12,2) not null,
  parcela_id uuid references public.parcelas(id) on delete set null,
  sector_id uuid references public.sectores(id) on delete set null,
  notas text
$c$);

select public.crear_tabla_usuario('albaranes', $c$
  fecha date not null,
  numero text,
  tipo text not null default 'Entrada',
  empresa text,
  importe numeric(12,2),
  texto text
$c$);

select public.crear_tabla_usuario('stock', $c$
  producto text not null,
  tipo text,
  cantidad numeric(12,2) not null default 0,
  unidad text,
  minimo numeric(12,2),
  ubicacion text
$c$);

select public.crear_tabla_usuario('riegos', $c$
  fecha date not null,
  sector_id uuid references public.sectores(id) on delete set null,
  horas numeric(8,2),
  m3 numeric(12,2),
  abonado text,
  notas text
$c$);

select public.crear_tabla_usuario('cosechas', $c$
  fecha date not null,
  sector_id uuid references public.sectores(id) on delete set null,
  cultivo text,
  kg numeric(12,2) not null,
  calidad text,
  notas text
$c$);

select public.crear_tabla_usuario('entregas', $c$
  fecha date not null,
  destino text not null,
  producto text,
  kg numeric(12,2) not null,
  precio_kg numeric(10,4),
  albaran text
$c$);
