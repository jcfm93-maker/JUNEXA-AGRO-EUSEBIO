-- Pruebas de la fase 2: fincas, parcelas, campañas, cultivos, vehículos y mantenimientos.

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'admin2@example.com'),
  ('00000000-0000-0000-0000-0000000000c2', 'trabajador2@example.com'),
  ('00000000-0000-0000-0000-0000000000c3', 'ajeno2@example.com');

create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;

create or replace function pg_temp.debe_fallar(sql text, que text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    raise notice 'Bien rechazado (%): %', que, sqlerrm;
    return;
  end;
  raise exception 'Debería haber fallado: %', que;
end $$;

select pg_temp.como('00000000-0000-0000-0000-0000000000c1');
select crear_organizacion('Fase 2 S.L.') as org \gset
reset role;
insert into miembros (organizacion_id, usuario_id, rol) values (:'org', '00000000-0000-0000-0000-0000000000c2', 'trabajador');

-- 1. Alta de finca, parcela y campaña con cultivo.
select pg_temp.como('00000000-0000-0000-0000-0000000000c1');
insert into fincas (organizacion_id, nombre, municipio) values (:'org', 'La Hoya', 'Caravaca') returning id as finca \gset
insert into parcelas (organizacion_id, finca_id, nombre, poligono, parcela, recinto, superficie_ha)
  values (:'org', :'finca', 'P1', '12', '145', '1', 4.2) returning id as parcela \gset
select crear_campana(:'org', '2025/26', '2025-09-01', '2026-08-31', false) as c1 \gset
insert into cultivos (organizacion_id, campana_id, parcela_id, cultivo, variedad, superficie_ha)
  values (:'org', :'c1', :'parcela', 'Almendro', 'Guara', 3);

-- 2. Nombre de finca duplicado no permitido.
select pg_temp.debe_fallar(format($$insert into fincas (organizacion_id, nombre) values (%L, 'la hoya ')$$, :'org'), 'finca duplicada');

-- 3. No se puede cultivar más superficie que la de la parcela.
select pg_temp.debe_fallar(format($$insert into cultivos (organizacion_id, campana_id, parcela_id, cultivo, variedad, superficie_ha)
  values (%L, %L, %L, 'Olivar', 'Picual', 1.5)$$, :'org', :'c1', :'parcela'), 'superficie excedida');
insert into cultivos (organizacion_id, campana_id, parcela_id, cultivo, variedad, superficie_ha)
  values (:'org', :'c1', :'parcela', 'Olivar', 'Picual', 1.2);

-- 4. La parcela no puede quedarse por debajo de lo cultivado.
select pg_temp.debe_fallar(format($$update parcelas set superficie_ha = 3 where id = %L$$, :'parcela'), 'reducción de parcela');
update parcelas set superficie_ha = 5 where id = :'parcela';

-- 5. Cosecha anterior a la siembra no permitida.
select pg_temp.debe_fallar(format($$insert into cultivos (organizacion_id, campana_id, parcela_id, cultivo, variedad, superficie_ha, fecha_siembra, fecha_cosecha)
  values (%L, %L, %L, 'Cereal', 'Cebada', 0.1, '2026-01-10', '2025-12-01')$$, :'org', :'c1', :'parcela'), 'cosecha antes de siembra');

-- 6. Nueva campaña: cierra la anterior y copia los cultivos.
select crear_campana(:'org', '2026/27', '2026-09-01', '2027-08-31', true) as c2 \gset
do $$ begin
  if (select count(*) from campanas where estado = 'abierta') <> 1 then raise exception 'Debe haber una sola campaña abierta'; end if;
  if (select estado from campanas where nombre = '2025/26') <> 'cerrada' then raise exception 'La anterior no se cerró'; end if;
  if (select count(*) from cultivos c join campanas k on k.id = c.campana_id where k.nombre = '2026/27') <> 2 then
    raise exception 'No se copiaron los cultivos';
  end if;
end $$;

-- 7. Las parcelas no se borran, se archivan; y queda en el histórico.
select pg_temp.debe_fallar(format($$delete from parcelas where id = %L$$, :'parcela'), 'borrado físico');
update parcelas set archivado_en = now() where id = :'parcela';
do $$ begin
  if not exists (select 1 from auditoria where tabla = 'parcelas' and operacion = 'archivar') then raise exception 'Archivado sin auditar'; end if;
  if not exists (select 1 from auditoria where tabla = 'cultivos' and operacion = 'crear') then raise exception 'Cultivo sin auditar'; end if;
end $$;
update parcelas set archivado_en = null where id = :'parcela';

-- 8. Vehículo y mantenimiento: el contador del vehículo sube solo.
insert into vehiculos (organizacion_id, nombre, tipo, contador, unidad, proxima_itv)
  values (:'org', 'Tractor principal', 'Tractor', 3400, 'h', '2027-04-13') returning id as veh \gset

-- 9. Un trabajador ve los datos y registra mantenimientos, pero no edita fincas ni vehículos.
select pg_temp.como('00000000-0000-0000-0000-0000000000c2');
do $$ begin
  if (select count(*) from fincas) <> 1 or (select count(*) from vehiculos) <> 1 then raise exception 'El trabajador no ve los datos'; end if;
end $$;
insert into mantenimientos (organizacion_id, vehiculo_id, fecha, tipo, contador, importe)
  values (:'org', :'veh', current_date, 'Cambio de aceite', 3450, 285.5);
update fincas set nombre = 'trabajador' where id = :'finca';
update vehiculos set nombre = 'trabajador' where id = :'veh';
select pg_temp.debe_fallar(format($$insert into fincas (organizacion_id, nombre) values (%L, 'Del trabajador')$$, :'org'), 'trabajador crea finca');
reset role;
do $$ begin
  if (select contador from vehiculos where nombre = 'Tractor principal') <> 3450 then raise exception 'El contador no se actualizó'; end if;
  if exists (select 1 from fincas where nombre = 'trabajador') or exists (select 1 from vehiculos where nombre = 'trabajador') then
    raise exception 'El trabajador modificó datos maestros';
  end if;
  if not exists (select 1 from auditoria where tabla = 'vehiculos' and operacion = 'modificar' and (datos_despues ->> 'contador')::int = 3450) then
    raise exception 'La subida de contador no quedó en el histórico';
  end if;
end $$;

-- 10. Mantenimiento con fecha futura no permitido.
select pg_temp.como('00000000-0000-0000-0000-0000000000c1');
select pg_temp.debe_fallar(format($$insert into mantenimientos (organizacion_id, vehiculo_id, fecha) values (%L, %L, current_date + 3)$$, :'org', :'veh'), 'fecha futura');

-- 11. Otra empresa no ve nada ni puede enlazar sus datos con los de esta.
select pg_temp.como('00000000-0000-0000-0000-0000000000c3');
select crear_organizacion('Ajena') as ajena \gset
do $$ begin
  if exists (select 1 from fincas) or exists (select 1 from parcelas) or exists (select 1 from campanas)
     or exists (select 1 from cultivos) or exists (select 1 from vehiculos) or exists (select 1 from mantenimientos) then
    raise exception 'Una empresa ajena ve datos de fase 2';
  end if;
end $$;
select crear_campana(:'ajena', '2025/26', '2025-09-01', '2026-08-31', false) as cajena \gset
select pg_temp.debe_fallar(format($$insert into cultivos (organizacion_id, campana_id, parcela_id, cultivo, variedad, superficie_ha)
  values (%L, %L, %L, 'Almendro', 'Guara', 0.1)$$, :'ajena', :'cajena', :'parcela'), 'cultivo sobre parcela ajena');
select pg_temp.debe_fallar(format($$insert into fincas (organizacion_id, nombre) values (%L, 'Intrusa')$$, :'org'), 'finca en empresa ajena');
select pg_temp.debe_fallar(format($$select crear_campana(%L, 'X', '2030-01-01', '2030-12-31', false)$$, :'org'), 'campaña en empresa ajena');
reset role;

select 'OK: todas las pruebas de la fase 2 pasan' as resultado;
