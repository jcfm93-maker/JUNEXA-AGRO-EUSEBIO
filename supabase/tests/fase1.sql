-- Pruebas de la fase 1: multi-empresa, RLS, auditoría y borrado lógico.
-- Ejecutar con scripts/test-db.sh. Cada bloque falla con una excepción si algo no cuadra.

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'eusebio@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'otra@example.com');

-- Helper para actuar como un usuario autenticado.
create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;

-- 1. Eusebio crea su empresa y queda como administrador.
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select crear_organizacion('Agro Eusebio') as org_a \gset
do $$
begin
  if (select count(*) from organizaciones) <> 1 then raise exception 'Eusebio debería ver 1 empresa'; end if;
  if (select rol from miembros limit 1) <> 'administrador' then raise exception 'Debería ser administrador'; end if;
end $$;

-- 2. Edita el nombre: queda en el histórico con antes y después.
update organizaciones set nombre = 'Agro Eusebio S.L.' where id = :'org_a';
do $$
declare r record;
begin
  select * into r from auditoria where tabla = 'organizaciones' and operacion = 'modificar';
  if r is null then raise exception 'Falta la modificación en auditoría'; end if;
  if r.datos_antes ->> 'nombre' <> 'Agro Eusebio' or r.datos_despues ->> 'nombre' <> 'Agro Eusebio S.L.' then
    raise exception 'Auditoría sin datos antes/después correctos';
  end if;
  if r.usuario_id <> '00000000-0000-0000-0000-00000000000a' then raise exception 'Auditoría sin usuario'; end if;
  if (select count(*) from auditoria where operacion = 'crear') < 2 then
    raise exception 'Faltan altas de empresa y miembro en auditoría';
  end if;
end $$;

-- 3. Un update sin cambios no ensucia el histórico.
update organizaciones set nombre = nombre where id = :'org_a';
do $$ begin
  if (select count(*) from auditoria where operacion = 'modificar') <> 1 then raise exception 'Update vacío auditado'; end if;
end $$;

-- 4. El histórico no se puede alterar.
do $$ begin
  begin
    update auditoria set tabla = 'x';
    raise exception 'Se pudo modificar auditoría';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 5. Otro usuario no ve nada de Agro Eusebio.
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select crear_organizacion('Otra Finca') as org_b \gset
do $$ begin
  if (select count(*) from organizaciones) <> 1 then raise exception 'B ve empresas ajenas'; end if;
  if (select count(*) from miembros) <> 1 then raise exception 'B ve miembros ajenos'; end if;
  if exists (select 1 from auditoria where organizacion_id <> (select id from organizaciones)) then
    raise exception 'B ve auditoría ajena';
  end if;
end $$;
update organizaciones set nombre = 'hack' where id = :'org_a';
reset role;
do $$ begin
  if exists (select 1 from organizaciones where nombre = 'hack') then raise exception 'B modificó una empresa ajena'; end if;
end $$;

-- 6. Un trabajador no puede ver el histórico ni editar la empresa.
insert into miembros (organizacion_id, usuario_id, rol) values (:'org_a', '00000000-0000-0000-0000-00000000000b', 'trabajador');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$ begin
  if exists (select 1 from auditoria a join organizaciones o on o.id = a.organizacion_id where o.nombre like 'Agro%') then
    raise exception 'Un trabajador ve el histórico';
  end if;
end $$;
update organizaciones set nombre = 'trabajador' where id = :'org_a';
reset role;
do $$ begin
  if exists (select 1 from organizaciones where nombre = 'trabajador') then raise exception 'Un trabajador editó la empresa'; end if;
end $$;

-- 7. Una empresa no se puede borrar físicamente; se archiva.
do $$ begin
  begin
    delete from organizaciones where nombre = 'Otra Finca';
    raise exception 'Se pudo borrar una empresa';
  exception when raise_exception then
    if sqlerrm not like 'No se permite eliminar%' then raise; end if;
  end;
end $$;
update organizaciones set archivado_en = now() where nombre = 'Otra Finca';
do $$ begin
  if not exists (select 1 from auditoria where operacion = 'archivar') then raise exception 'Archivado no auditado'; end if;
end $$;

select 'OK: todas las pruebas de la fase 1 pasan' as resultado;
