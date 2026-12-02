-- OCR de documentos: nuevos campos económicos, enlace al documento original y almacenamiento privado.
-- Ejecutar en Supabase > SQL Editor después de schema.sql.

-- Gastos
alter table public.gastos
  add column if not exists tipo_documento text,
  add column if not exists numero text,
  add column if not exists cif text,
  add column if not exists base_imponible numeric(12,2),
  add column if not exists iva_pct numeric(5,2),
  add column if not exists cuota_iva numeric(12,2),
  add column if not exists descuentos numeric(12,2);

-- Albaranes
alter table public.albaranes
  add column if not exists cif text,
  add column if not exists base_imponible numeric(12,2),
  add column if not exists iva_pct numeric(5,2),
  add column if not exists cuota_iva numeric(12,2);

-- Entregas
alter table public.entregas
  add column if not exists importe numeric(12,2);

-- Enlace con el documento original (en las tres tablas)
do $$
declare t text;
begin
  foreach t in array array['gastos', 'albaranes', 'entregas'] loop
    execute format('alter table public.%I
      add column if not exists documento_hash text,
      add column if not exists documento_nombre text,
      add column if not exists documento_paginas int,
      add column if not exists documento_ruta text,
      add column if not exists ocr_confianza int,
      add column if not exists lineas jsonb', t);
    execute format('create index if not exists %I on public.%I (user_id, documento_hash)', t || '_doc_hash_idx', t);
  end loop;
end $$;

-- Bucket privado para los documentos originales: cada usuario solo accede a su carpeta (<user_id>/...)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/tiff', 'application/pdf'])
on conflict (id) do nothing;

drop policy if exists "documentos propios: leer" on storage.objects;
create policy "documentos propios: leer" on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "documentos propios: subir" on storage.objects;
create policy "documentos propios: subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "documentos propios: actualizar" on storage.objects;
create policy "documentos propios: actualizar" on storage.objects for update to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text);
