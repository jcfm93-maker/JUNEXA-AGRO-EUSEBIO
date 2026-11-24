import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";

// Depende de la sesión: se renderiza en cada petición.
export const instant = false;

const ROLES: Record<string, string> = {
  administrador: "Todo, incluido el histórico y los datos de la empresa.",
  encargado: "Crea y edita fincas, parcelas, campañas, cultivos y vehículos.",
  trabajador: "Consulta los datos y registra mantenimientos.",
};

export default async function Usuarios() {
  const { organizacion, usuario } = await obtenerContexto();
  const supabase = await createClient();
  const { data: miembros } = await supabase
    .from("miembros")
    .select("usuario_id, rol, creado_en")
    .eq("organizacion_id", organizacion.id)
    .order("creado_en");

  return (
    <>
      <div className="head">
        <div>
          <h1>Usuarios y permisos</h1>
          <p>Quién tiene acceso a {organizacion.nombre} y qué puede hacer.</p>
        </div>
      </div>
      <section className="panel">
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Rol</th>
                <th>Desde</th>
              </tr>
            </thead>
            <tbody>
              {(miembros ?? []).map((m) => (
                <tr key={m.usuario_id}>
                  <td>{m.usuario_id === usuario.id ? `${usuario.email} (tú)` : `Usuario ${m.usuario_id.slice(0, 8)}`}</td>
                  <td style={{ textTransform: "capitalize" }}>{m.rol}</td>
                  <td>{new Date(m.creado_en).toLocaleDateString("es-ES")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint" style={{ margin: 0 }}>
          Las invitaciones a encargados y trabajadores llegarán en una próxima fase.
        </p>
      </section>
      <section className="panel">
        <h2>Qué puede hacer cada rol</h2>
        {Object.entries(ROLES).map(([r, t]) => (
          <div key={r}>
            <b style={{ textTransform: "capitalize" }}>{r}</b>: {t}
          </div>
        ))}
      </section>
    </>
  );
}
