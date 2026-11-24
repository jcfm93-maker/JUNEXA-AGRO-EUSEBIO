-- Endurece permisos según el asesor de seguridad de Supabase.
-- Supabase concede por defecto EXECUTE a PUBLIC/anon/authenticated en funciones nuevas.

revoke execute on function auditar_tabla(regclass) from public, anon, authenticated;
revoke execute on function proteger_borrado(regclass) from public, anon, authenticated;
revoke execute on function registrar_auditoria() from public, anon, authenticated;
revoke execute on function crear_organizacion(text, text) from public, anon;
revoke execute on function es_miembro(uuid) from public, anon;
revoke execute on function tiene_rol(uuid, rol_miembro[]) from public, anon;
grant execute on function crear_organizacion(text, text) to authenticated;
grant execute on function es_miembro(uuid) to authenticated;
grant execute on function tiene_rol(uuid, rol_miembro[]) to authenticated;

revoke all on organizaciones, miembros, auditoria from anon;

alter function auditar_tabla(regclass) set search_path = public;
alter function proteger_borrado(regclass) set search_path = public;
alter function tocar_actualizado_en() set search_path = public;
alter function impedir_borrado_fisico() set search_path = public;
alter function auditoria_inmutable() set search_path = public;
