import Link from "next/link";
import { notFound } from "next/navigation";
import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";

// Depende de la sesión: se renderiza en cada petición.
export const instant = false;

export default async function Administrador() {
  const { organizacion, rol } = await obtenerContexto();
  if (rol !== "administrador") notFound();
  const supabase = await createClient();
  const cuenta = async (t: string) =>
    (await supabase.from(t).select("id", { count: "exact", head: true }).eq("organizacion_id", organizacion.id)).count ?? 0;
  const [fincas, parcelas, cultivos, vehiculos, ops] = await Promise.all([
    cuenta("fincas"),
    cuenta("parcelas"),
    cuenta("cultivos"),
    cuenta("vehiculos"),
    cuenta("auditoria"),
  ]);

  return (
    <>
      <div className="head">
        <div>
          <h1>Administrador</h1>
          <p>Control de los datos guardados de {organizacion.nombre}.</p>
        </div>
      </div>
      <div className="stats">
        <div className="stat">
          <span>Fincas</span>
          <strong>{fincas}</strong>
        </div>
        <div className="stat">
          <span>Parcelas</span>
          <strong>{parcelas}</strong>
        </div>
        <div className="stat">
          <span>Cultivos registrados</span>
          <strong>{cultivos}</strong>
        </div>
        <div className="stat">
          <span>Vehículos</span>
          <strong>{vehiculos}</strong>
        </div>
        <div className="stat">
          <span>Operaciones en el histórico</span>
          <strong>{ops}</strong>
        </div>
      </div>
      <section className="panel">
        <h2>Accesos</h2>
        <div className="row" style={{ gap: 16 }}>
          <Link href="/historico">Histórico de operaciones</Link>
          <Link href="/configuracion">Datos de la explotación</Link>
          <Link href="/configuracion/usuarios">Usuarios y permisos</Link>
        </div>
        <p className="hint" style={{ margin: 0 }}>
          Los datos se guardan en la base de datos con copias automáticas diarias. La exportación a Excel, CSV y PDF y las copias con archivos llegan en la fase 7.
        </p>
      </section>
    </>
  );
}
